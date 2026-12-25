# AI Usage / 残量（旧：Codex Usage）

> **Note / お知らせ**: Renamed from **Codex Usage / Codex 残量** to **AI Usage / 残量**. The GitHub repository URL (`codex-usage-overlay`) and executable filename (`Codex Usage.exe`) remain unchanged so existing links and startup shortcuts continue to work. / 複数AI対応に伴い表示名を **AI Usage / 残量** へ変更しました（既存リンク・自動起動ショートカット保護のため、リポジトリURLと実行ファイル名 `Codex Usage.exe` はそのまま維持しています）。

[Illustrated guide / 個別解説](https://note.com/happy_duck780/n/n98e53f17d74a)

[Download source ZIP for Windows / Windows用ソースZIPを取得](https://github.com/FURUYAN1234/codex-usage-overlay/archive/refs/heads/main.zip) · [GitHub repository / GitHubリポジトリ](https://github.com/FURUYAN1234/codex-usage-overlay)

A small Windows overlay for Codex, Antigravity, Muse Code, and Claude usage limits, reset times, and Codex credit balances. Supports collapsible cards, provider reordering, a graphical dark HUD mini mode, dynamic tray percentage icons, and auto-fit window height. The window and system tray show English and Japanese together. / Codex・Antigravity・Muse Code・Claudeの利用枠の残り、リセット予定時刻、Codexのクレジット残高を小さなWindowsウィンドウでまとめて確認できます。サービス別の折りたたみ・並び替え・グラフィカルな小型HUDバー・トレイ％アイコン・自動高さフィットに対応し、ウィンドウとトレイは英日併記です。

## Screenshots / 画面

![Codex, Antigravity, Muse Code and Claude usage windows with sample values / Codex・Antigravity・Muse Code・Claudeの利用枠とクレジット残高の表示例（サンプル値）](docs/assets/app-screen.png)

![Graphical dark HUD mini mode with ring gauges / 円形リングゲージ付きの小型HUDモード（サンプル値）](docs/assets/mini-screen.png)

Codex refreshes every 5 minutes, Muse Code every 10 minutes, and Antigravity/Claude every 15 minutes in parallel, so each provider updates independently without blocking others. Use **Refresh / 更新** to fetch immediately, **↑ / ↓** to reorder providers, **▾ / ▸** to collapse unused services, **Mini / 小型** to switch to the compact ring-gauge HUD bar, and **Pin / 最前面** to keep the overlay above other windows. The × button hides it to the system tray (showing the live remaining `%` on the tray icon and taskbar title). To exit, right-click the tray icon and select **Quit / 終了**. / Codexは5分ごと、Muse Codeは10分ごと、Antigravity・Claudeは15分ごとに並列・独立して自動更新します。「更新」で今すぐ再取得、`↑ / ↓` で表示順の変更、`▾ / ▸` で未加入サービスの折りたたみ、`Mini / 小型` でリングゲージ付きの小型HUDバーへの切替、`Pin / 最前面` で常に手前表示ができます。×でトレイに収納してもトレイアイコンやタイトルに残り％が表示され、終了するときはトレイアイコンを右クリックして「終了」を選びます。

Credit balances show up to two decimal places. Hover over the number for the full value. Antigravity shows remaining percentages and reset times for each model group (such as Gemini Models and Claude and GPT models). Unsubscribed services such as Muse Code automatically collapse into a single compact row unless expanded manually. / Codexのクレジット残高は小数第2位まで表示し、数値にマウスを重ねると全桁を確認できます。Antigravityはモデルグループごと（Gemini Models、Claude and GPT models など）の5時間枠・週間枠を表示します。Muse Codeなど未契約のサービスは手動で開かない限り自動で1行に折りたたまれます。

## How it works & detailed operations guide / 仕組みと詳しい操作ガイド（図表）

### 1. Read-only quota flow & supported providers / 4サービスの残量取得ルートと対応条件

![Read-only quota flow and security boundaries for Codex, Antigravity, Claude and Muse Code / 4サービスの残量取得ルートと安全境界](docs/assets/guide-architecture.png)

| Service / サービス | Read-only source / 取得ルート | Auto-refresh / 自動更新 | Displayed quotas / 表示内容 | Requirements & notes / 必要条件・備考 |
| --- | --- | --- | --- | --- |
| **Codex** | `codex app-server` (`account/rateLimits/read`) | Every 5 min / 5分ごと | 5h window, weekly window, reset times, credit balance | Codex Desktop or Codex CLI signed in / ログイン済みで利用可 |
| **Antigravity** | `agy usage --json` | Every 15 min / 15分ごと | Per-model-group 5h & weekly windows (Gemini / Claude & GPT) | Google Antigravity CLI (`agy`) signed in / ログイン済みで利用可 |
| **Claude** | Official OAuth usage API (`api.anthropic.com/api/oauth/usage`) | Every 15 min / 15分ごと | 5h window, weekly window, reset times | Claude paid plan (`Pro / Max / Ultra`) signed in to Claude Code (included in Claude app plan) / Claude有料プラン込み |
| **Muse Code** | `muse usage --json` (Windows / WSL Ubuntu) | Every 10 min / 10分ごと | 5h window, weekly window, reset times | Requires Muse Code plan (auto-collapses if unsubscribed). **Meta's consumer Muse desktop app subscription is separate and currently has no public API/CLI to read remaining quota.** / Muse Code専用プラン向け（未契約時は自動折りたたみ。Museデスクトップ版のサブスク残量取得手段は現在未提供） |

### 2. Quick start, buttons & display modes / 導入手順・ボタン操作・画面モード一覧

![Quick start steps, button/shortcut table and 3 display modes / 導入手順とボタン・画面モード操作ガイド](docs/assets/guide-operations.png)

| Control / 操作・ボタン | Action / 動作 | Notes / 使いどころ |
| --- | --- | --- |
| **Mini / 小型** | Switch to graphical dark HUD bar (~72 px tall) / 円形リングゲージ付きのダークHUD小型バーへ切替 | Collapsed providers are hidden automatically and bar width shrinks to fit / 折りたたみ中のサービスは自動で省略・幅最適化 |
| **⤢ 展開** or click any gauge | Return to full view / 通常画面へ復帰 | Auto-fits window height to show all expanded cards cleanly with no wasted margin / 全カードが収まる高さへ自動フィット |
| **▾ / ▸** (left of service badge) | Collapse / expand a service / 任意サービスの折りたたみ・展開 | Persisted across restarts; collapsed rows still show compact `%` chips / 設定保存・折りたたみ中も％チップ表示 |
| **↑ / ↓** (top-right of card) | Reorder services / 表示順の上下入れ替え | Persisted; also controls Mini bar order and tray priority / 小型バー・トレイ優先順にも連動 |
| **Sign in / ログイン** (when needed) | Windowless browser sign-in / 黒窓なしブラウザー認証 | Runs official CLI hidden, opens browser, shows code inline, auto-refreshes / 認証完了後に自動で残量再取得 |
| **Pin / 最前面** | Toggle always-on-top / 常に最前面表示を切替 | Persisted across restarts / 次回起動時も維持 |
| **Refresh / 更新** (`↻` in Mini) | Fetch all providers immediately / 全サービスを今すぐ並列再取得 | Each service updates independently / 遅いサービスを待たずに順次反映 |
| **×** or **`Ctrl+Shift+U`** | Hide to / show from system tray / トレイへ収納・再表示 | Tray icon dynamically draws live `%` + bar; right-click tray → **Quit / 終了** to exit / 収納中もトレイで％確認、終了は右クリック→終了 |

## Missing information / 取得できない情報

![One usage window and an unavailable credit balance with sample values / 利用枠が一つだけ取得でき、残高が表示できない場合の例（サンプル値）](docs/assets/availability-screen.png)

Available windows vary by account. The app shows the windows Codex and Antigravity return and displays **Unavailable / 取得不可** when a value or balance is missing. Codex and Antigravity errors are handled independently, and after a failed refresh each section keeps and labels any previously fetched values. / 取得できる利用枠はアカウントによって異なります。CodexおよびAntigravityから返った枠だけを表示し、値や残高が返らないときは「取得不可」と表示します。Codex側とAntigravity側のエラーは独立して扱い、更新に失敗したときも前回の値があれば各セクションにその旨を表示します。

Interrupted Codex connections can trigger up to three read attempts per refresh within a 60-second deadline. Transient Antigravity CLI timeouts retry once automatically without retrying authentication errors. Connection interruptions and timeouts have separate messages. / Codexの通信が途切れたときは、1回の更新につき60秒以内に最大3回まで取得を試みます。Antigravity CLIの一時的なタイムアウトは認証エラーを除き1回だけ自動再試行します。通信断とタイムアウトは異なる文言で表示します。

## Getting started / 導入

Requires 64-bit Windows and at least one supported tool signed in: Codex Desktop/CLI, Google Antigravity CLI (`agy`), Claude Code (Pro/Max/Ultra plan), or Muse Code CLI (`muse` on Windows or WSL Ubuntu; note that Meta's consumer Muse desktop app subscription is a separate contract and currently provides no public API or CLI to read its remaining quota). / Windowsの64bit環境と、対応ツールのいずれかのログイン状態が必要です：Codex Desktop/CLI、Google Antigravity CLI（`agy`）、Claude Code（Pro/Max/Ultra プラン）、Muse Code CLI（WindowsまたはWSL Ubuntu上の `muse`。なおコンシューマー向けMuseデスクトップアプリのサブスクは別契約であり、現在その残量を取得する公式手段は提供されていません）。

1. On Windows, install Node.js 22 or newer, then download and extract the [source ZIP / ソースZIP](https://github.com/FURUYAN1234/codex-usage-overlay/archive/refs/heads/main.zip). / WindowsでNode.js 22以上を用意し、ソースZIPを取得して展開します。
2. Open PowerShell in the extracted project folder and run `npm ci` followed by `npm start`. For a previously packaged Windows ZIP, extract it and run `Codex Usage.exe` with its accompanying files. / 展開先でPowerShellを開き、`npm ci`、`npm start` の順に実行します。既にWindows用パッケージZIPをお持ちの場合は、全体を展開し、同梱ファイルと同じフォルダーの `Codex Usage.exe` を起動します。
3. Wait for the first refresh. If a provider needs sign-in, click the sign-in button on its card (it opens your browser without a console window and refreshes automatically) or click **Refresh / 更新**. / 初回取得を待ちます。ログインが必要なサービスはカード内のログインボタンから（黒い窓を出さずにブラウザーで認証でき、完了後に自動更新されます）ログインするか、「更新」を押してください。

The executable is unsigned. This app uses your existing official sign-ins, so no manual API key input is required. / 実行ファイルは未署名です。各サービスの公式ログイン状態を利用するため、このアプリへのAPIキー手入力は不要です。

### Start at sign-in / Windowsサインイン時の起動

Create a shortcut to `Codex Usage.exe`, press Win+R, open `shell:startup`, and place the shortcut there. Remove the shortcut to disable automatic startup. / `Codex Usage.exe` のショートカットを作成し、Win＋Rで `shell:startup` を開いてその中に置きます。自動起動を解除するときはショートカットを削除します。

## Data handling / データの扱い

The app reads usage metadata strictly in read-only mode: Codex `app-server` (`account/rateLimits/read`), Antigravity (`agy usage --json`), Muse Code (`muse usage --json`), and Claude OAuth usage (`GET https://api.anthropic.com/api/oauth/usage` using local Claude Code credentials). Only normalized remaining percentages, reset times, plan tier labels, and Codex credit balances pass to the renderer; credentials, OAuth tokens, conversation logs, and raw backend errors are never exposed. / 各サービスの残量は読み取り専用でのみ取得します（Codex `account/rateLimits/read`、Antigravity `agy usage --json`、Muse Code `muse usage --json`、Claude 公式OAuth残量API）。整形済みの残り％・リセット時刻・プラン名・Codexクレジット残高だけを画面へ渡し、認証情報・トークン・会話ログ・生のエラー文面は一切画面へ渡しません。

This is an unofficial app. Changes to provider responses or your environment may affect retrieval. / 非公式アプリです。各サービスの返却形式や利用環境が変わると、取得できなくなる場合があります。

## Run from source / ソースからの実行

```powershell
npm ci
npm run smoke
npm start
```

To build and verify the Windows x64 ZIP, run the following from a clean checkout on Windows with Node.js and Python 3 installed. / Windows x64用ZIPを作成して検証するには、Node.jsとPython 3が入ったWindowsで、クリーンなチェックアウトから次のコマンドを実行します。

```powershell
npm ci
npm run pack
python scripts/verify_package.py build
python scripts/verify_package.py verify release-build/CodexUsage-v1.4.0-windows-x64.zip
```

The verifier compares the extracted files against the internal SHA-256 manifest. / 検証スクリプトは、ZIPを展開して同梱のSHA-256マニフェストと照合します。

## Changelog / 更新履歴

- **v1.4.0 (2026-12-25)**: Added Muse Code (`muse usage --json`) and Claude Code (Pro/Max/Ultra OAuth usage API) monitoring alongside Codex and Antigravity; added per-provider collapse (with auto-collapse for unsubscribed Muse Code), provider reordering (`↑/↓`), graphical dark HUD Mini mode with SVG ring gauges and dual progress bars, auto-fit window height with content max-height cap, dynamic tray `%` badge icon and taskbar `%` title, and windowless browser sign-in flow. / Codex・Antigravityに加えてMuse Code（`muse usage --json`）とClaude Code（Pro/Max/Ultra 公式OAuth残量API）に対応しました。サービス別折りたたみ（Muse Code未契約時の自動折りたたみ付き）、表示順の並び替え（`↑/↓`）、SVGリングゲージと2段メーター付きのダークHUD小型モード、中身に合わせた高さ自動フィット＆上限制御、トレイの動的％アイコンとタスクバー％タイトル、黒い窓を出さないブラウザーログイン機能を追加しています。
- **v1.3.0 (2026-12-25)**: Added Antigravity quota monitoring (`agy usage --json`) alongside Codex in a single bilingual window, with parallel independent refresh (Codex every 5 min, Antigravity every 15 min, plus manual refresh), per-provider stale-value fallback, and read-only transport safeguards. / Codexに加えてAntigravityの残量表示（`agy usage --json`）を1画面に統合しました。Codex（5分）とAntigravity（15分）の並列・独立更新、手動更新、片側失敗時の前回値保持、読み取り専用境界を追加しています。
- **v1.2.0 (2026-11-05)**: Bilingual English/Japanese UI and tray labels, connection retry handling, and portable Windows ZIP with SHA-256 verification. / 英日併記UI・トレイ、通信断時の再試行、SHA-256検証付きWindows用ZIPに対応しました。

## License / 利用条件

FURU-owned code is free to use under the [FURU Application Terms / FURU アプリ利用条件](LICENSE), a custom source-available license. Electron and other third-party components retain their respective licenses. / FURUのコードは、ソースを公開する独自の利用条件に基づいて無料で利用できます。Electronなど第三者の部分には、それぞれのライセンスが適用されます。

## Other apps and workflows / その他のアプリ・ワークフロー

[AI Manga Creative Suite overview / AIまんが制作エコシステムの全体案内](https://note.com/happy_duck780/n/nbdf826604ce7)

| Tool / ツール | Purpose / 用途 | Links / リンク |
| --- | --- | --- |
| Super FURU AI 4-koma System / Super FURU AI 4コマシステム | Manga generation / 漫画生成 | [GitHub](https://github.com/FURUYAN1234/nano-banana-pro) · [Guide / 解説](https://note.com/happy_duck780/n/ndf063558c1f5) |
| AI Image Bridge / クリスタ用AI画像編集プラグイン | Edit CLIP STUDIO PAINT layers with AI / クリスタのレイヤーをAIで編集 | [GitHub](https://github.com/FURUYAN1234/ai-image-bridge) · [Guide / 解説](https://note.com/happy_duck780/n/n6747a089fce7) |
| AI Story Maker / AI物語メーカー | Story and plot creation / 物語・プロット作成 | [GitHub](https://github.com/FURUYAN1234/story-maker) · [Guide / 解説](https://note.com/happy_duck780/n/nd3d972922868) |
| AI Character Sheet Maker / AIキャラクターシートメーカー | Character reference sheets / キャラクター資料作成 | [GitHub](https://github.com/FURUYAN1234/character-sheet-maker) · [Guide / 解説](https://note.com/happy_duck780/n/neccbebd7d957) |
| AI Comic Translation Tool / AI漫画翻訳ツール | Manga translation / 漫画翻訳 | [GitHub](https://github.com/FURUYAN1234/comic-translation) · [Guide / 解説](https://note.com/happy_duck780/n/ne462dfc55ec8) |
| PanoForge / 360度AIパノラマ生成ツール | 360-degree backgrounds / 360度背景生成 | [GitHub](https://github.com/FURUYAN1234/panoforge) · [Guide / 解説](https://note.com/happy_duck780/n/nb53b121fef88) |
| AI Voice Comic Maker / AI音声コミックメーカー | Voiced comic videos / 漫画の音声付き動画化 | [GitHub](https://github.com/FURUYAN1234/ai-voice-comic-maker) · [Guide / 解説](https://note.com/happy_duck780/n/ndc6533c1512f) |
| Monogatari Buzz Maker / 物語バズメーカー | Trend research and creative planning / 話題調査・創作企画 | [GitHub](https://github.com/FURUYAN1234/viral-radar) · [Guide / 解説](https://note.com/happy_duck780/n/ncc593101d77f) |
| Narrated Video Maker / ナレーション動画メーカー | Narrated videos with subtitles and BGM / ナレーション・字幕・BGM付き動画 | [GitHub](https://github.com/FURUYAN1234/gemini-narration-studio) · [Guide / 解説](https://note.com/happy_duck780/n/n97d49c1c98b1) |
| FURU Animation Studio / アニメ制作スタジオ | Animate manga with dialogue, music and sound effects / 漫画の人物を動かし、台詞・劇伴・効果音を合わせる | [GitHub](https://github.com/FURUYAN1234/furu-animation-studio) · [Guide / 解説](https://note.com/happy_duck780/n/nf9a11835069c) |
| FURU Voice Lens | Two-model speaker comparison / 2モデルによる声紋照合 | [GitHub](https://github.com/FURUYAN1234/furu-voice-lens) · [Guide / 解説](https://note.com/happy_duck780/n/n500688eb2cb5) |
| MiniMax H3 Video / MiniMax H3動画生成 | T2V, I2V and Ref2V workflows / 文章・開始画像・参照画像から動画生成 | [GitHub](https://github.com/FURUYAN1234/comfyui-h3-workflows) · [Guide / 解説](https://note.com/happy_duck780/n/n15e732b3147b) |
| MiniMax H3 MV / MiniMax H3ミュージックビデオ | Music videos from completed songs / 完成曲からMV制作 | [GitHub](https://github.com/FURUYAN1234/comfyui-h3-workflows) · [Guide / 解説](https://note.com/happy_duck780/n/ne8a84cb6db37) |
| KomaOrbit / 一枚絵から3D構図を探すツール | Explore viewpoints and export images / 視点の調整・画像出力 | [GitHub](https://github.com/FURUYAN1234/comfyui-h3-workflows) · [Guide / 解説](https://note.com/happy_duck780/n/n3f68482d5edd) |
| Long Video AnimeSharp Upscaler / 長尺動画AnimeSharpアップスケーラー | Video upscaling with audio retention / 音声を保持して動画を拡大 | [GitHub](https://github.com/FURUYAN1234/comfyui-long-video-upscaler) · [Guide / 解説](https://note.com/happy_duck780/n/n0f190160e307) |
| Japanese Song Creation / 日本語おまかせ作曲（LM Studio × YuE2） | Lyrics and song creation / 歌詞・歌の制作 | [GitHub](https://github.com/FURUYAN1234/ComfyUI-YuE2-Japanese) · [Guide / 解説](https://note.com/happy_duck780/n/n57df44cf7fd2) |
| Japanese Narration / 日本語おまかせナレーション | Voice consultation and speech synthesis / 声の相談・音声生成 | [GitHub](https://github.com/FURUYAN1234/ComfyUI-Local-Narration-Japanese) · [Guide / 解説](https://note.com/happy_duck780/n/nda7ed302d544) |
| MangaScreen JP / 日本語操作・原寸出力対応版 | Manga lines, fills and screentones / 漫画の線画・ベタ・網点処理 | [GitHub](https://github.com/FURUYAN1234/ComfyUI-MangaScreen-JP) · [Guide / 解説](https://note.com/happy_duck780/n/n5c89a250fb82) |
| Local Handoff MCP / ローカルの作業引き継ぎ | Resume work between Codex and Antigravity in the same project folder / 同じ作業フォルダーでCodexとAntigravityの作業を引き継ぐ | [GitHub](https://github.com/FURUYAN1234/local-handoff-mcp) · [Guide / 解説](https://note.com/happy_duck780/n/n806c7bc6de94) |
| AI Tracer Nazori-kun / AIトレーサー なぞり君 | Replay inking and original-color fills in a browser / ブラウザーでペン入れと元色の彩色を再生 | [Web app / 公開アプリ](https://furuyan1234.github.io/ai-tracer-nazori-kun/) · [GitHub](https://github.com/FURUYAN1234/ai-tracer-nazori-kun) · [Guide / 解説](https://note.com/happy_duck780/n/n75301de9493a) |

## CLIP Drop / 習作・ベータ版

クリスタの .clip を SVG・PSD・PNG に変換するWindows用の習作です。 / An experimental Windows converter for Clip Studio Paint files.

- [GitHub](https://github.com/FURUYAN1234/clip-drop) · [note](https://note.com/happy_duck780/n/n8a38199a75db)
