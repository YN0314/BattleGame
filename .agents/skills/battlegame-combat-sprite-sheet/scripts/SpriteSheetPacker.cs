using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;

public static class BattleGameSpriteSheetPacker {
    private const int Border = 3;

    public sealed class Layout {
        public int columns, cellWidth, cellHeight, originX, originY;
        public int? rows;
        public double artScale;
        public Source[] sources;
        public Frame[] frames;
    }

    public sealed class Source {
        public string id, file, background;
        public int columns, rows;
        public int? alphaThreshold, minComponentPixels;
        public bool removeSaturatedFringe;
    }

    public sealed class Frame {
        public string pose, source, anchor;
        public int cell, lift, offsetX;
        public int? slot, targetHeight;
        public double? scale;
    }

    public sealed class RectangleDefinition {
        public string Pose { get; set; }
        public int X { get; set; }
        public int Y { get; set; }
        public int Width { get; set; }
        public int Height { get; set; }
        public int OriginX { get; set; }
        public int OriginY { get; set; }
    }

    public sealed class Result {
        public RectangleDefinition[] Frames { get; set; }
        public double ArtScale { get; set; }
        public int Width { get; set; }
        public int Height { get; set; }
        public int FrameCount { get { return Frames.Length; } }
    }

    private sealed class Shape {
        public List<int> Pixels = new List<int>();
        public int Left = int.MaxValue, Top = int.MaxValue, Right = -1, Bottom = -1;
        public Rectangle Bounds { get { return Rectangle.FromLTRB(Left, Top, Right + 1, Bottom + 1); } }
        public void Add(int index, int width) {
            Pixels.Add(index);
            int x = index % width, y = index / width;
            Left = Math.Min(Left, x);
            Right = Math.Max(Right, x);
            Top = Math.Min(Top, y);
            Bottom = Math.Max(Bottom, y);
        }
    }

    private sealed class SourceSheet {
        public int Width, Height;
        public byte[] Pixels;
        public List<Shape> Shapes;
        public bool Opaque;
    }

    private static SourceSheet Read(Source source, string path) {
        const int light = 224;
        using (var original = new Bitmap(path))
        using (var bitmap = original.Clone(new Rectangle(0, 0, original.Width, original.Height), PixelFormat.Format32bppArgb)) {
            int width = bitmap.Width, height = bitmap.Height, count = width * height;
            var data = bitmap.LockBits(new Rectangle(0, 0, width, height), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            var pixels = new byte[count * 4];
            Marshal.Copy(data.Scan0, pixels, 0, pixels.Length);
            bitmap.UnlockBits(data);
            bool opaque = source.background == "light";
            int threshold = source.alphaThreshold ?? 128;
            int cellArea = (width / source.columns) * (height / source.rows);
            int minimumArea = source.minComponentPixels ?? Math.Max(1, cellArea / 140);
            var mask = new byte[count];
            for (int j = 0; j < count; j++) {
                int i = 4 * j;
                int b = pixels[i], g = pixels[i + 1], r = pixels[i + 2];
                if (opaque) {
                    mask[j] = (byte)(Math.Min(b, Math.Min(g, r)) >= light ? 0 : 1);
                } else if (pixels[i + 3] >= threshold) {
                    int max = Math.Max(b, Math.Max(g, r)), min = Math.Min(b, Math.Min(g, r));
                    bool neon = max >= 240 && min <= 50 && (g >= 220 || r >= 220 || (b >= 240 && r <= 50));
                    mask[j] = (byte)(source.removeSaturatedFringe && neon ? 0 : 1);
                }
            }

            var shapes = new List<Shape>();
            int[] adjacent = new int[4];
            for (int p = 0; p < count; p++) {
                if (mask[p] != 1) continue;
                var shape = new Shape();
                mask[p] = 2;
                shape.Add(p, width);
                for (int q = 0; q < shape.Pixels.Count; q++) {
                    int j = shape.Pixels[q], x = j % width;
                    adjacent[0] = x == 0 ? -1 : j - 1;
                    adjacent[1] = x == width - 1 ? -1 : j + 1;
                    adjacent[2] = j - width;
                    adjacent[3] = j + width;
                    foreach (int i in adjacent) {
                        if (i < 0 || i >= count || mask[i] != 1) continue;
                        mask[i] = 2;
                        shape.Add(i, width);
                    }
                }
                if (shape.Pixels.Count >= minimumArea) shapes.Add(shape);
            }
            return new SourceSheet { Width = width, Height = height, Pixels = pixels, Opaque = opaque, Shapes = shapes };
        }
    }

    private static Bitmap Cutout(SourceSheet image, Shape shape) {
        Rectangle bounds = shape.Bounds;
        var cutout = new Bitmap(bounds.Width, bounds.Height, PixelFormat.Format32bppArgb);
        var data = cutout.LockBits(new Rectangle(0, 0, bounds.Width, bounds.Height), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
        var pixels = new byte[bounds.Width * bounds.Height * 4];
        var inside = new byte[bounds.Width * bounds.Height];
        foreach (int source in shape.Pixels) {
            int x = source % image.Width - bounds.Left, y = source / image.Width - bounds.Top;
            inside[y * bounds.Width + x] = 1;
        }
        if (image.Opaque) {
            // Preserve white details surrounded by the outlines, such as the sneakers and the shirt.
            var exterior = new Queue<int>();
            Action<int> visit = i => {
                if (inside[i] != 0) return;
                inside[i] = 2;
                exterior.Enqueue(i);
            };
            for (int x = 0; x < bounds.Width; x++) {
                visit(x);
                visit((bounds.Height - 1) * bounds.Width + x);
            }
            for (int y = 0; y < bounds.Height; y++) {
                visit(y * bounds.Width);
                visit(y * bounds.Width + bounds.Width - 1);
            }
            while (exterior.Count > 0) {
                int i = exterior.Dequeue(), x = i % bounds.Width, y = i / bounds.Width;
                if (x > 0) visit(i - 1);
                if (x < bounds.Width - 1) visit(i + 1);
                if (y > 0) visit(i - bounds.Width);
                if (y < bounds.Height - 1) visit(i + bounds.Width);
            }
        }

        for (int y = 0; y < bounds.Height; y++) {
            for (int x = 0; x < bounds.Width; x++) {
                int destination = y * bounds.Width + x;
                if (inside[destination] == 2 || (!image.Opaque && inside[destination] == 0)) continue;
                int source = (y + bounds.Top) * image.Width + x + bounds.Left;
                Array.Copy(image.Pixels, source * 4, pixels, destination * 4, 4);
                if (image.Opaque) pixels[destination * 4 + 3] = 255;
            }
        }
        Marshal.Copy(pixels, 0, data.Scan0, pixels.Length);
        cutout.UnlockBits(data);
        return cutout;
    }

    private static Shape[] Map(Source source, SourceSheet image) {
        var slots = new Shape[checked(source.columns * source.rows)];
        foreach (var shape in image.Shapes) {
            int x = (shape.Left + shape.Right) * source.columns / (2 * image.Width);
            int y = (shape.Top + shape.Bottom) * source.rows / (2 * image.Height);
            int index = y * source.columns + x;
            if (slots[index] != null)
                throw new InvalidDataException("More than one figure in source " + source.id + " cell " + index);
            if (shape.Left == 0 || shape.Right == image.Width - 1 || shape.Top == 0 || shape.Bottom == image.Height - 1)
                throw new InvalidDataException("Figure touches the image edge in source " + source.id + " cell " + index);
            slots[index] = shape;
        }
        return slots;
    }

    private static Rectangle Destination(Layout layout, Frame frame, RectangleDefinition cell, SourceSheet source, Shape shape) {
        var bounds = shape.Bounds;
        bool waist = frame.anchor == "waist";
        int minY = waist ? bounds.Top + bounds.Height * 49 / 100 : bounds.Bottom - bounds.Height * 8 / 100;
        int maxY = waist ? bounds.Top + bounds.Height * 61 / 100 : bounds.Bottom;
        var xBand = shape.Pixels.Where(p => p / source.Width >= minY && p / source.Width <= maxY)
            .Select(p => p % source.Width).OrderBy(x => x).ToArray();
        int center = bounds.Left + bounds.Width / 2;
        if (xBand.Length > 0) {
            center = waist ? xBand[xBand.Length / 2] :
                (xBand[xBand.Length / 20] + xBand[xBand.Length * 19 / 20]) / 2;
        }
        double scale = frame.targetHeight.HasValue ? (double)frame.targetHeight.Value / bounds.Height : frame.scale ?? 1.0;
        scale = Math.Min(scale, (layout.originY - frame.lift - 5.0) / bounds.Height);
        int left = layout.originX + frame.offsetX - (int)Math.Round((center - bounds.Left) * scale);
        int width = (int)Math.Round(bounds.Width * scale), height = (int)Math.Round(bounds.Height * scale);
        int top = layout.originY - frame.lift - height;
        if (width <= 0 || height <= 0 || left < Border || left + width > cell.Width - Border ||
            top < Border || top + height > cell.Height - Border)
            throw new InvalidDataException("Figure does not fit output margins for " + frame.pose + " (" + frame.source + " cell " + frame.cell + ")");
        return new Rectangle(cell.X + left, cell.Y + top, width, height);
    }

    private static void Draw(Bitmap sheet, Layout layout, Result result, Dictionary<string, SourceSheet> images,
        Dictionary<string, Shape[]> slots) {
        using (var graphics = Graphics.FromImage(sheet)) {
            graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
            graphics.PixelOffsetMode = PixelOffsetMode.HighQuality;
            graphics.CompositingMode = CompositingMode.SourceCopy;
            for (int i = 0; i < layout.frames.Length; i++) {
                var frame = layout.frames[i];
                var image = images[frame.source];
                var shape = slots[frame.source][frame.cell];
                if (shape == null)
                    throw new InvalidDataException("No figure in source " + frame.source + " cell " + frame.cell);
                var destination = Destination(layout, frame, result.Frames[i], image, shape);
                using (var cutout = Cutout(image, shape))
                using (var attributes = new ImageAttributes()) {
                    attributes.SetWrapMode(WrapMode.TileFlipXY);
                    graphics.DrawImage(cutout, destination, 0, 0, cutout.Width, cutout.Height, GraphicsUnit.Pixel, attributes);
                }
            }
        }
    }

    private static void Verify(Bitmap sheet, Layout layout, Result result) {
        var data = sheet.LockBits(new Rectangle(0, 0, sheet.Width, sheet.Height), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        var pixels = new byte[checked(data.Stride * sheet.Height)];
        try {
            Marshal.Copy(data.Scan0, pixels, 0, pixels.Length);
        } finally {
            sheet.UnlockBits(data);
        }

        var occupied = new HashSet<int>(result.Frames.Select(frame =>
            frame.Y / layout.cellHeight * layout.columns + frame.X / layout.cellWidth));
        int slotCount = sheet.Width / layout.cellWidth * (sheet.Height / layout.cellHeight);
        for (int slot = 0; slot < slotCount; slot++) {
            bool hasPixels = false;
            int cellX = slot % layout.columns * layout.cellWidth, cellY = slot / layout.columns * layout.cellHeight;
            for (int y = 0; y < layout.cellHeight; y++) {
                for (int x = 0; x < layout.cellWidth; x++) {
                    int i = (y + cellY) * data.Stride + (x + cellX) * 4;
                    if (pixels[i + 3] == 0) continue;
                    if (x < Border || x >= layout.cellWidth - Border || y < Border || y >= layout.cellHeight - Border)
                        throw new InvalidDataException("Nontransparent border in output cell " + slot);
                    hasPixels = true;
                }
            }
            if (hasPixels != occupied.Contains(slot))
                throw new InvalidDataException("Unexpected output cell occupancy at " + slot);
        }
    }

    private static Dictionary<string, Source> ValidateLayout(Layout layout) {
        if (layout == null || layout.columns <= 0 || layout.rows <= 0 || layout.cellWidth <= 2 * Border ||
            layout.cellHeight <= 2 * Border || layout.originX < 0 || layout.originX >= layout.cellWidth ||
            layout.originY <= Border + 2 || layout.originY >= layout.cellHeight || !(layout.artScale > 0) ||
            double.IsInfinity(layout.artScale) || layout.sources == null || layout.sources.Length == 0 ||
            layout.frames == null || layout.frames.Length == 0)
            throw new InvalidDataException("Invalid layout dimensions, origin, art scale, sources, or frames.");

        var sources = new Dictionary<string, Source>(StringComparer.Ordinal);
        foreach (var source in layout.sources) {
            if (source == null || String.IsNullOrWhiteSpace(source.id) || String.IsNullOrWhiteSpace(source.file) ||
                source.columns <= 0 || source.rows <= 0 ||
                (source.background != null && source.background != "alpha" && source.background != "light") ||
                source.alphaThreshold < 1 || source.alphaThreshold > 255 || source.minComponentPixels < 1 ||
                sources.ContainsKey(source.id))
                throw new InvalidDataException("Invalid source layout or duplicate source ID.");
            sources.Add(source.id, source);
        }
        return sources;
    }

    private static Result BuildResult(Layout layout, Dictionary<string, Source> sources) {
        var frames = new RectangleDefinition[layout.frames.Length];
        var occupied = new HashSet<int>();
        for (int i = 0; i < frames.Length; i++) {
            var frame = layout.frames[i];
            Source source;
            if (frame == null || String.IsNullOrWhiteSpace(frame.pose) || frame.source == null ||
                !sources.TryGetValue(frame.source, out source) || frame.cell < 0 ||
                frame.cell >= checked(source.rows * source.columns) || frame.lift < 0 ||
                frame.targetHeight <= 0 || frame.scale <= 0 ||
                (frame.scale.HasValue && (double.IsInfinity(frame.scale.Value) || double.IsNaN(frame.scale.Value))) ||
                (frame.targetHeight.HasValue && frame.scale.HasValue) ||
                (frame.anchor != null && frame.anchor != "feet" && frame.anchor != "waist"))
                throw new InvalidDataException("Invalid frame definition at index " + i);

            int slot = frame.slot ?? i;
            if (slot < 0 || !occupied.Add(slot))
                throw new InvalidDataException("Invalid or duplicate output cell " + slot);
            frames[i] = new RectangleDefinition {
                Pose = frame.pose,
                X = checked(slot % layout.columns * layout.cellWidth),
                Y = checked(slot / layout.columns * layout.cellHeight),
                Width = layout.cellWidth,
                Height = layout.cellHeight,
                OriginX = layout.originX,
                OriginY = layout.originY
            };
        }
        int requiredRows = occupied.Max() / layout.columns + 1;
        int rows = layout.rows ?? requiredRows;
        if (rows < requiredRows) throw new InvalidDataException("An output cell is outside the declared rows.");
        return new Result {
            ArtScale = layout.artScale,
            Frames = frames,
            Width = checked(layout.columns * layout.cellWidth),
            Height = checked(rows * layout.cellHeight)
        };
    }

    public static Result Write(string layoutPath, string output, bool overwrite) {
        if (!String.Equals(Path.GetExtension(output), ".png", StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("The output must be a PNG path.", "output");
        if (File.Exists(output) && !overwrite) throw new IOException("Output exists: " + output);
        var layout = new JavaScriptSerializer().Deserialize<Layout>(File.ReadAllText(layoutPath));
        var sources = ValidateLayout(layout);
        var result = BuildResult(layout, sources);
        var images = new Dictionary<string, SourceSheet>(StringComparer.Ordinal);
        var slots = new Dictionary<string, Shape[]>(StringComparer.Ordinal);
        foreach (var source in sources.Values) {
            string path = Path.GetFullPath(Path.Combine(Path.GetDirectoryName(layoutPath), source.file));
            if (String.Equals(path, output, StringComparison.OrdinalIgnoreCase))
                throw new IOException("The output must be separate from the source sheets.");
            var image = Read(source, path);
            images.Add(source.id, image);
            slots.Add(source.id, Map(source, image));
        }

        using (var sheet = new Bitmap(result.Width, result.Height, PixelFormat.Format32bppArgb)) {
            Draw(sheet, layout, result, images, slots);
            Verify(sheet, layout, result);
            string pending = Path.Combine(Path.GetDirectoryName(output), Guid.NewGuid() + ".png");
            try {
                sheet.Save(pending, ImageFormat.Png);
                if (overwrite && File.Exists(output)) File.Replace(pending, output, null);
                else File.Move(pending, output);
            } finally {
                if (File.Exists(pending)) File.Delete(pending);
            }
        }
        return result;
    }
}
