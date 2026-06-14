# 事業収支モジュール 設計

## 目的

ボリュームスタディに「収支・利回り」を追加し、計画ボリュームから初期の事業性
（賃料収入 → NOI → 利回り → 出口の開発利益）を率ベースで一気通貫に見込めるようにする。

## スコープ

- 率ベースの軽量モデル（初期検討向け。項目分解は行わない）。
- 静的な開発利益まで（保有期間・借入・年次CF・IRRは対象外）。
- 共益費は実効賃料に含む前提。土地取得額は既存の坪単価入力を流用。

## アーキテクチャ

- 計算は `compute()` 内に追加し、結果を `R.fin` オブジェクトへ格納する。
- `renderResults` は `R.fin` を表示するのみ（計算を持たない）。
- これにより `test-suite.js` から `R.fin` の各値を数値検証できる（既存の純計算テスト方針を踏襲）。
- 入力は左ペインに「6. 事業収支条件」セクションを新設。出力は結果エリアに「事業収支」カードを1枚追加。

## 入力（`S` に追加。率ベース）

| 状態キー | 項目 | 単位 | 既定値 |
|---|---|---|---|
| `rentTsubo` | 賃料単価 | 円/坪/月 | 住宅 9,000 / オフィス 18,000 |
| `vacancy` | 空室率 | % | 5 |
| `opexRatio` | 運営経費率（対満室賃料） | % | 20 |
| `buildUnit` | 建築費単価（延床） | 万円/坪 | 住宅 110 / オフィス 120 |
| `softCostRatio` | 付帯・諸経費率（対建築費） | % | 20 |
| `capRate` | 還元利回り Cap Rate | % | 5.0 |
| `saleCostRatio` | 売却諸経費率 | % | 4 |

- 賃料単価・建築費単価は用途（`S.use`）切替時に未編集なら既定値を入れ替える。
  ユーザーが手入力した値は用途切替で上書きしない。

## 計算モデル

`tsubo(x) = x * 0.3025`、金額は万円基準。

```
収益床(坪)   = tsubo(planGFA × eff/100)        // 既存 useGFA を坪換算
満室賃料 GPI = 収益床 × rentTsubo × 12          // 円 → 万円換算(/10000)
実効総収入   = GPI × (1 − vacancy/100)
運営経費     = GPI × opexRatio/100
NOI          = 実効総収入 − 運営経費
建築費       = tsubo(planGFA) × buildUnit
諸経費       = 建築費 × softCostRatio/100
土地取得額   = 既存 landCost（siteの坪単価×敷地坪）
総事業費     = 土地取得額 + 建築費 + 諸経費
表面利回り   = GPI / 総事業費
実質利回り   = NOI / 総事業費
売却価格     = NOI / (capRate/100)
開発利益     = 売却価格 × (1 − saleCostRatio/100) − 総事業費
開発利益率   = 開発利益 / 総事業費
```

`R.fin` フィールド: `rentArea, gpi, egi, opex, noi, buildCost, softCost, landCost,
totalCost, grossYield, noiYield, salePrice, devProfit, devMargin`。

`planGFA` が 0、または分母（総事業費・Cap）が 0 のときは `R.fin = null`（カード非表示）。

## 出力カード「事業収支」

- 収入: 満室賃料(年)、NOI
- 費用: 建築費、総事業費（土地 / 建築 / 諸経費の内訳を small で併記）
- 指標: 表面利回り %、実質利回り %、開発利益（万円/億円）、開発利益率 %（正負で `ok`/`ng` 色分け）
- 出口: 売却想定価格（@Cap%）

金額表記は既存 `money()` を流用（万円→億円自動切替）。

## テスト（`test-suite.js` に追加）

純計算として `R.fin` を検証する:

1. **NOI整合**: `noi ≈ egi − opex`、`egi ≈ gpi × (1−vacancy)`。
2. **総事業費整合**: `totalCost ≈ landCost + buildCost + softCost`。
3. **利回り定義**: `grossYield ≈ gpi/totalCost`、`noiYield ≈ noi/totalCost`、かつ `noiYield < grossYield`。
4. **Cap感応**: `capRate` を下げると `salePrice` が上がる（単調）。
5. **開発利益符号**: 高Cap×低賃料で `devProfit < 0`、低Cap×高賃料で `devProfit > 0`。
6. **planGFA=0/未閉合**: `R.fin === null`。

## 非対象（明示）

借入・レバレッジ・IRR、年次キャッシュフロー、税、消費税、補助金、段階賃料、
個別経費項目（BM/PM・修繕・公租公課・保険の分解）。フッターの注記に「収支は
率ベースの初期概算」を追記する。
