# Codex Usage / Codex 残量

[Illustrated guide / 個別解説](https://note.com/happy_duck780/n/n98e53f17d74a)

[Download source ZIP for Windows / Windows用ソースZIPを取得](https://github.com/FURUYAN1234/codex-usage-overlay/archive/refs/heads/main.zip) · [GitHub repository / GitHubリポジトリ](https://github.com/FURUYAN1234/codex-usage-overlay)

A small Windows overlay for Codex and Antigravity usage limits, reset times and Codex credit balances. The window and system tray show English and Japanese together. / CodexとAntigravityの利用枠の残り、リセット予定時刻、Codexのクレジット残高を小さなWindowsウィンドウでまとめて確認できます。ウィンドウとトレイは英日併記です。

## Screenshots / 画面

![Codex and Antigravity usage windows and credit balance with sample values / CodexとAntigravityの利用枠とクレジット残高の表示例（サンプル値）](docs/assets/app-screen.png)

Codex usage refreshes every 5 minutes and Antigravity usage refreshes every 15 minutes in parallel, so Codex results appear immediately without waiting for Antigravity. Use **Refresh / 更新** to fetch both immediately and **Pin / 最前面** to keep the overlay above other windows. The × button hides it to the tray. To exit, right-click the tray icon and select **Quit / 終了**. / Codexは5分ごと、Antigravityは15分ごとに並列・独立して自動更新するため、Codexの表示はAntigravityの取得完了を待たずに反映されます。「更新」で両方を今すぐ取得でき、「最前面」でウィンドウを手前に固定できます。×でトレイに収納し、終了するときはトレイアイコンを右クリックして「終了」を選びます。

Credit balances show up to two decimal places. Hover over the number for the full value. Antigravity shows remaining percentages and reset times for each model group (such as Gemini Models and Claude and GPT models). / Codexのクレジット残高は小数第2位まで表示します。数値にマウスを重ねると全桁を確認できます。Antigravityはモデルグループごと（Gemini Models、Claude and GPT models など）の5時間枠・週間枠の残り％とリセット予定時刻を表示します。

## Missing information / 取得できない情報

![One usage window and an unavailable credit balance with sample values / 利用枠が一つだけ取得でき、残高が表示できない場合の例（サンプル値）](docs/assets/availability-screen.png)

Available windows vary by account. The app shows the windows Codex and Antigravity return and displays **Unavailable / 取得不可** when a value or balance is missing. Codex and Antigravity errors are handled independently, and after a failed refresh each section keeps and labels any previously fetched values. / 取得できる利用枠はアカウントによって異なります。CodexおよびAntigravityから返った枠だけを表示し、値や残高が返らないときは「取得不可」と表示します。Codex側とAntigravity側のエラーは独立して扱い、更新に失敗したときも前回の値があれば各セクションにその旨を表示します。

Interrupted Codex connections can trigger up to three read attempts per refresh within a 60-second deadline. Transient Antigravity CLI timeouts retry once automatically without retrying authentication errors. Connection interruptions and timeouts have separate messages. / Codexの通信が途切れたときは、1回の更新につき60秒以内に最大3回まで取得を試みます。Antigravity CLIの一時的なタイムアウトは認証エラーを除き1回だけ自動再試行します。通信断とタイムアウトは異なる文言で表示します。

## Getting started / 導入

Requires 64-bit Windows and Codex Desktop or Codex CLI on PATH. To also display Antigravity quotas, install and sign in to Google Antigravity CLI (`agy` on PATH or `%USERPROFILE%\.gemini\bin\agy.exe`). Sign in to the account you want to monitor in each app. / Windowsの64bit環境と、Codex DesktopまたはPATHに登録されたCodex CLIが必要です。Antigravityの残量も表示するには、Google Antigravity CLI（PATH上の `agy` または `%USERPROFILE%\.gemini\bin\agy.exe`）を導入しログインしておきます。確認したいアカウントでそれぞれログインしてください。

1. On Windows, install Node.js 22 or newer, then download and extract the [source ZIP / ソースZIP](https://github.com/FURUYAN1234/codex-usage-overlay/archive/refs/heads/main.zip). / WindowsでNode.js 22以上を用意し、ソースZIPを取得して展開します。
2. Open PowerShell in the extracted project folder and run `npm ci` followed by `npm start`. For a previously packaged Windows ZIP, extract it and run `Codex Usage.exe` with its accompanying files. / 展開先でPowerShellを開き、`npm ci`、`npm start` の順に実行します。既にWindows用パッケージZIPをお持ちの場合は、全体を展開し、同梱ファイルと同じフォルダーの `Codex Usage.exe` を起動します。
3. Wait for the first refresh. If it fails, check your Codex or Antigravity sign-in and click **Refresh / 更新**. / 初回取得を待ちます。取得できない場合はCodexやAntigravityのログイン状態を確認して「更新」を押してください。

The executable is unsigned. This app uses your existing Codex and Antigravity sign-ins, so no API key input is required. / 実行ファイルは未署名です。既存のCodexおよびAntigravityのログイン状態を利用するため、このアプリへのAPIキー入力は不要です。

### Start at sign-in / Windowsサインイン時の起動

Create a shortcut to `Codex Usage.exe`, press Win+R, open `shell:startup`, and place the shortcut there. Remove the shortcut to disable automatic startup. / `Codex Usage.exe` のショートカットを作成し、Win＋Rで `shell:startup` を開いてその中に置きます。自動起動を解除するときはショートカットを削除します。

## Data handling / データの扱い

The app starts Codex `app-server`, reads usage metadata with `account/rateLimits/read`, and closes its helper process. For Antigravity, it runs `agy usage --json` in read-only mode, normalizes quota percentages and reset times only, and terminates the child process on completion or cancel. Neither path reads or exposes credentials, conversation logs, or arbitrary backend errors. / Codexの `app-server` を起動し、`account/rateLimits/read` で利用枠とクレジットの情報を読み取ったあと補助プロセスを終了します。Antigravity側は読み取り専用の `agy usage --json` のみを実行し、残り％とリセット時刻だけを整形して終了・中断時に子プロセスを確実に閉じます。認証情報・会話ログ・生のエラー文面は画面へ渡しません。

This is an unofficial app. Changes to Codex or Antigravity responses or your environment may affect retrieval. / 非公式アプリです。CodexやAntigravityの返却形式や利用環境が変わると、取得できなくなる場合があります。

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
python scripts/verify_package.py verify release-build/CodexUsage-v1.3.0-windows-x64.zip
```

The verifier compares the extracted files against the internal SHA-256 manifest. / 検証スクリプトは、ZIPを展開して同梱のSHA-256マニフェストと照合します。

## Changelog / 更新履歴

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
