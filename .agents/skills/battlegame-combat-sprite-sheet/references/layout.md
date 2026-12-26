# 配置JSONと組み立て

配置JSONは原画の数や技の数に合わせて作業用に作る。原画のパスはJSONのあるフォルダーからの相対パス、または絶対パス。次は待機2コマと別画像のジャンプ1コマを、1行に並べる例。

```json
{
  "columns": 3,
  "cellWidth": 320,
  "cellHeight": 256,
  "originX": 144,
  "originY": 224,
  "artScale": 4,
  "sources": [
    { "id": "idle", "file": "idle-source.png", "columns": 2, "rows": 1 },
    { "id": "jump", "file": "jump-source.png", "columns": 1, "rows": 1 }
  ],
  "frames": [
    { "pose": "idle", "source": "idle", "cell": 0, "targetHeight": 192 },
    { "pose": "idle", "source": "idle", "cell": 1, "targetHeight": 190 },
    { "pose": "jump", "source": "jump", "cell": 0, "targetHeight": 147, "lift": 34, "anchor": "waist" }
  ]
}
```

- `cell` は原画内の番号で、左上を0として左から右、上から下に数える。出力は `frames` の順で埋める。既存定義に合わせて空欄や順序を指定するには `slot` に出力セル番号、必要ならルートの `rows` に行数を指定する。同じ原画コマを複数の出力コマで再利用できる。
- 原画の人物サイズは画像ごとに違う。切り出し後の `targetHeight` または縮尺の `scale` のどちらかを必要に応じて指定する。省略時の縮尺は1。立ち姿の高さは目安としてゲーム内48〜50単位×`artScale`。同じ動作のコマは原則として同じ縮尺を使い、しゃがみやジャンプの姿勢による高さの違いを残す。`lift` と `offsetX` は出力ピクセル単位。水平位置は既定で足元から推定し、空中や寝姿で足が片側に寄る場合は `anchor: "waist"` で胴付近を基準にできる。
- 原画は透過を基本にする。明るい無地背景で輪郭が閉じている原画には `background: "light"` を指定できる。白い服や靴の縁を出力で確認する。透過原画の検出は `alphaThreshold`（既定128）、小さなゴミの判定は `minComponentPixels`（既定はセル面積に応じて算出）で調整できる。透明化の過程で原画に極端な原色の縁が残った場合だけ、色が欠けないことを確認して `removeSaturatedFringe: true` を使う。
- 背景処理と位置合わせの後に、すべての出力コマの透明な余白と空欄を検証する。エラーに挙がった原画セルに人物が複数入る場合は切り出しを分ける。横幅が足りない場合はキャラクターの縮尺と足元の位置を確認したうえでセルの余白を増やす。

BattleGameルートからWindows PowerShellで実行する例。`-SheetId` と `-ImagePath` を両方渡すと、PNGに対応する `Game.Data.Sheets` の定義を標準出力に返す。既存の定義を使うときはこの2引数を省略できる。

```powershell
& 'SKILLの場所/scripts/pack-sheet.ps1' -Layout $layoutPath -Output 'assets/example_sheet.png' `
    -SheetId 'example_sheet' -ImagePath 'assets/example_sheet.png'
```

この環境でローカルのスクリプト実行が制限される場合は、`powershell.exe -ExecutionPolicy RemoteSigned -File` で実行するプロセスに限って設定する。
