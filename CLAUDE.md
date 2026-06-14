# ボリュームスタディ — Claude Code 開発ガイド

## プロジェクト概要

不動産デベロッパー向けの初期ボリューム検討ツール。敷地形状を2D描画 → 法規条件を入力 → 容積・建蔽・斜線制限を計算 → 3Dで計画建物を可視化。

**現在のスタック**:
- **Frontend**: Vanilla JS (Canvas 2D + Three.js)
- **計算コア**: 純JavaScript (幾何 + 規制エンジン)
- **配布**: シングルHTML ファイル (CDN依存なし、ローカル実行可)

---

## Subagent 構成

4つの専門エージェントで分担:

| エージェント | モデル | 責務 | ツール |
|------------|--------|------|--------|
| **implementer-sonnet** | Sonnet 4.6 | 規制エンジン、幾何計算、FAR/BCR/斜線ロジック | Create, Edit, Bash |
| **auditor-haiku** | Haiku 4.5 | 数値検証、回帰テスト、エッジケース発見 | Bash, View |
| **designer-sonnet** | Sonnet 4.6 | UI/UX、Canvas/WebGL、インタラクション設計 | Create, Edit |
| **architect-opus** | Opus 4.6 | 設計レビュー、システム整合性チェック、決定ガイド | View (読み取り専用) |

---

## 開発フロー

### 新機能追加の例: 「日影規制」を実装する

1. **あなた（メインセッション）**: 
   ```
   @implementer-sonnet に、午前9時の等時間日影図を計算するロジックを追加してください。
   日影時間帯H(m) = (h - 1.5) / tan(冬至南中高度) の簡易式で OK。
   サンプルテスト: 高さ18m、緯度35°N → H≒11m を期待。
   ```

2. **implementer-sonnet** → 実装
   ```
   日影関数を追加、testコードを書く、Bash で動作確認
   ```

3. **あなた（メインセッション）**: 
   ```
   @auditor-haiku 、この日影実装を以下で検証してください:
   - 高さ [5, 10, 15, 20, 25] m での出力が単調増加か
   - 手計算例との誤差が ±0.5m 以内か
   ```

4. **auditor-haiku** → テスト実行、結果報告

5. **あなた（メインセッション）**: 
   ```
   @designer-sonnet に、3D ビューで日影ゾーン（半透明グレー）を追加してください。
   時刻スライダー 9:00-16:00 で日影が移動するアニメーション表示。
   ```

6. **designer-sonnet** → 日影可視化を実装

7. **あなた（メインセッション）**: 
   ```
   @architect-opus に、全体の設計を確認してもらいます。
   - 日影計算と既存の斜線ロジックが重複していないか
   - パフォーマンス影響（毎フレーム再計算は避けるべき）
   - UX：ユーザーが日影ON/OFF を簡単に切り替えられるか
   ```

8. **architect-opus** → 設計レビュー、承認/指摘

---

## トークン節約のコツ

### 1. 明確な責務分離
- implementer: コア計算のみ
- designer: UI のみ
- auditor: テストのみ

互いに干渉しない。メインセッションが統合。

### 2. コンテキスト圧縮
- subagent を呼ぶときは、「次のファイルの行 50-120 を修正してください」と範囲指定
- 不要な行は見せない
- テスト結果は JSON で返す（プレーンテキストより短い）

### 3. バッチ委任
```
@implementer-sonnet
1. floor-area 計算を最適化（現在 O(n²) → O(n)）
2. north-slant テスト3ケースを追加

合計実装量は 30 行程度。コンテキストウィンドウの 5% 以内で返してください。
```

### 4. 並列実行
```
@implementer-sonnet で幾何バグを修正
@designer-sonnet で UI レイアウトを改善
（この2つは独立なので同時実行可能）
```

---

## ローカル開発手順

### 1. Claude Code をセットアップ
```bash
npm install -g @anthropic-ai/claude-code
claude-code init  # .claude/ ディレクトリが作成される
```

### 2. このプロジェクトで Claude Code を開く
```bash
cd volume-study-project
claude-code  # ブラウザで開く
```

### 3. subagent を認識させる
Claude Code が自動的に `.claude/agents/*.md` を読み込みます。
`/agents` コマンドで一覧を確認。

### 4. index.html をブラウザで実行
```bash
npx http-server  # または python3 -m http.server 8000
# http://localhost:8000/index.html へアクセス
```

---

## 次の優先機能（v2 ロードマップ）

### High Priority
- [ ] **日影規制**: 等時間日影図、南中高度と緯度対応
- [ ] **天空率**: 天空率による斜線緩和度の比較
- [ ] **駐車台数**: 附置義務台数を自動計算（都道府県別ルール）

### Medium Priority
- [ ] **複数ボリューム案の比較**: A案/B案を並べて見る
- [ ] **断面図**: 南北・東西断面で法規チェック
- [ ] **用地取得シミュレーション**: 坪単価の変動で事業性を再計算

### Low Priority
- [ ] **地区計画対応**: カスタムルール入力
- [ ] **既存建物解体シミュレーション**: 敷地内配置提案
- [ ] **GIS 統合**: 地図上から敷地を取得

---

## Subagent の呼び方

### 自動委任（description で マッチした場合）
```
このコード、数値バグがあるので検証してください。
→ auditor-haiku が自動で起動
```

### 明示的指定（確実）
```
@implementer-sonnet に、FAR計算式をJIS建築用語で注釈つけて修正してください。

@designer-sonnet に、3D ビューのカメラ初期位置を改善してください。

@architect-opus にこれまでの変更を設計レビューしてもらいます。
```

---

## 推奨読み込みファイル

新しいエージェントを追加したときは、このガイドも同時に更新。
```bash
git add .claude/agents/*.md CLAUDE.md
git commit -m "Add new subagent: xxx"
```

---

## FAQ

**Q: subagent の呼び出しはトークンがかかるの?**
A: Yes. 各呼び出しで新しいコンテキストウィンドウが開くため、トークン消費は単一セッションの 6-10 倍になります。
代わりに、メインセッション内のコンテキスト圧縮を減らせます（ auto-compaction が起きない）。

**Q: subagent 同士で協調できる?**
A: 今のバージョンでは No。subagent はメインセッションとのみ通信。
Subagent A の結果を Subagent B に渡したい場合、メインが中継します。

**Q: subagent の model を変更できる?**
A: Yes. `.claude/agents/xxx.md` の frontmatter で `model: claude-sonnet-4-6` など指定。
動的変更は Claude Code v1.2+ で対応予定。

---

**Last updated**: 2026-06-13 by Yudai
