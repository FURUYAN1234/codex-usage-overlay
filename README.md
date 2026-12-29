# AI Usage / 残量（旧：Codex Usage）v1.7.7

## 初めて使う方へ / Quick start · 1.7.7

[Windows x64 単体EXE / Standalone EXE](https://github.com/FURUYAN1234/codex-usage-overlay/releases/download/v1.7.7/AI-Usage-1.7.7-windows-x64.exe) · [ソースZIP / Source ZIP](https://github.com/FURUYAN1234/codex-usage-overlay/archive/refs/heads/main.zip) · [GitHub](https://github.com/FURUYAN1234/codex-usage-overlay)

単体EXEは未署名です。入手元と配布ページの SHA256SUMS.txt を確認してください。単体版はデラックスで起動し、更新は新しいEXEと手動で入れ替えます。自動更新対応の従来版とは設定の保存先が異なります。

The standalone EXE is unsigned. Check its source and SHA256SUMS.txt before opening. It starts in Deluxe, has separate preferences from the auto-updating installation and can be updated by replacing the EXE.

1. Windows x64用の **AI-Usage-1.7.7-windows-x64.exe** を保存してダブルクリックします。初回展開に少し時間がかかります。起動バッチ、管理者権限、Node.jsの導入、音声の追加ダウンロードは不要です。設定は現在のWindowsユーザーのアプリデータに保存されます。
   Save and double-click the Windows x64 EXE. Allow time for extraction. No batch file, administrator access, Node.js installation or separate voice download is required. Settings are stored in the current Windows account.
2. **GoogleアカウントはAI Usageに入力しません。** Antigravityの利用枠はログイン済みのAntigravity CLIから取得します。予定はCodexに接続したGoogleカレンダーから読み取ります。Antigravityと同じGoogleアカウントを選べますが、カレンダーの利用許可は別です。接続済みなら再入力せず「更新」。未接続ならCodex側でGoogleカレンダーを接続してから「更新」を押します。
   **Do not enter Google credentials in AI Usage.** Antigravity uses its signed-in CLI. For events, connect Google Calendar in Codex. The same Google account can be selected, with separate Calendar authorization. When already connected, just press Refresh.
3. カレンダーの右側に今日・明日の予定を表示します。日付を選ぶとその日と翌日に切り替わり、「今日」で戻ります。時計・祝日・アラーム・タイマーはGoogle連携なしで利用できます。利用枠の取得には対象のCLIとログインが必要です。T3の履歴にはローカルのT3データ、GPUの一部の値にはNVIDIAの計測環境が必要です。
   The agenda shows today and tomorrow, or a selected date and the next day. Choose Today to return. Clock, holidays, alarms and timers work without Calendar. Quotas require the corresponding signed-in tools. Run history uses local T3 data. Some GPU readings require NVIDIA telemetry.

「設定」→ 配色は自動（Windowsに追従）・ライト・ダークから選択。「確定」で保存、×・Escで破棄します。見出しのドラッグで配置を交換し、矢印で非表示にできます。上部の「表示」でチェックして「確定」すると元に戻ります。中央にはStrataの接続状態も表示します（ローカルの8080・8082でモデル一覧を確認、生成件数には含めません）。システムの「全項目」で右側を2段に拡張し、4つのグラフとGPU・システム・ドライブ・通信の表を同時表示します。ベル → タイマーで通知音・日本語音声・文面を選択します。終了すると通知は鳴りません。

In Settings choose Auto (Windows), Light or Dark. Apply saves edits. × or Esc discards edits. Drag headings to swap panels and hide with the chevrons. Restore via Panels → check → Apply. Strata shows model service availability on localhost ports 8080 and 8082. It is not counted as an active job. System → All sensors expands the right column to show four charts and four hardware tables together. Use the bell → Timer to choose sound, Japanese voice and text. Keep the app running for alerts.


### アラームの声を選ぶ / Choosing an alarm voice

ベル →「日本語音声」で内蔵のkome、またはPCにインストール済みのWindows日本語音声を選びます。komeの3サイズは同じ話者です。「声を聴く」は声だけ、下の▶は「通知音を聴く」「通知音 → 声を聴く」「声 → 通知音を聴く」のように再生内容を表示し、1回だけ再生します。試聴で予約は追加されません。アラームやタイマーごとに声を保存します。Windowsの音声データは同梱せず、追加のサービス登録は不要です。選んだ音声が使えないときは表示で通知します。

Open the bell and choose Japanese voice. Use the bundled kome voice (three sizes) or one of the Japanese voices installed in Windows. Hear voice previews speech alone. The lower ▶ button displays the playback order and plays the selection once without saving. Each alarm or timer remembers its own voice. Windows voices are not bundled. If the chosen voice is unavailable, the app displays an error.

## 予約と通知 / Alarms and playback

時計横の次の通知は時刻と残り時間を表示します。ベルで最大24件の予約を管理できます。日付指定、日本の祝日除外、再生回数と順序、1〜30分の6段階のスヌーズに対応。「声を聴く」で入力した言葉だけを確認できます。スリープ抑止は既定でオフ。設定から予約中のみ、または起動中は表示も維持する設定を選べます。手動スリープや終了中は鳴りません。

The next alert appears beside the clock. Use the bell to manage up to 24 alarms and timers. Set a date, skip Japanese holidays, choose playback order, repetition and snooze time. Hear voice previews a message. Keep awake is off by default. You can prevent idle sleep while alerts are pending or keep the display on while the app runs. Manual sleep or exiting stops alerts.

## 障害の前後を調べる / Investigating a slowdown

デラックスの「設定」→「診断・MCP」で「診断ログを記録」をオンにして「確定」。もう一度同じ画面を開き「時系列で見る」を押すと、直近10分の記録を確認できます。日時を選ぶとPCの現地時刻で前後5分を表示します。「変化のみ」「要確認」で絞り込めます。記録は初期状態でオフです。開始前の状況は復元できません。MCP接続は不要です。

In Deluxe, open Settings → Diagnostics & MCP, enable diagnostic logging and apply. Reopen the panel and open the timeline. Inspect the last ten minutes or select a PC-local time for five minutes on either side. Filter by changes or warnings. Recording starts only after opt-in. MCP access is optional.

[Stratum](https://github.com/foxn2000/stratum) を参考にしたのは、変化を時系列でたどる考え方です。AI Usage 自身がPCで取得した数値を使う独自実装です。Stratumのコードや素材は含みません。中央の「Strata」は別のローカルサービスです。

Stratum inspired the idea of reviewing changes over time. AI Usage uses its own implementation and local measurements. No Stratum code or assets are included. The Strata indicator refers to a separate local service.

## Deluxe mode / デラックス表示

Open Deluxe from the standard window, mini bar or tray. It combines per-window quotas with token history, active T3 jobs, PC telemetry and a read-only three-month Google Calendar view. / 通常・小型・トレイから全画面に切り替え、時間枠ごとの残量、トークン履歴、T3の実行状況、PC負荷、Googleの3か月予定表を表示できます。

[日英操作ガイド / Manual](docs/AI_Usage_Manual_JA_EN.pdf) · [デラックスの使い方](docs/deluxe.md)


![Five supported AI tools, illustrative weekly quotas / 主要５AIの週間枠の表示例](docs/assets/thumbnail.png)

**Check five AI tools in one Windows window. / 主要５AIの残り枠を、Windowsの小窓でまとめて確認。**

Codex · Antigravity · Muse Code · Claude Code · **Grok Build**

See the percentage remaining, the next reset and the last successful check for each service. / 残量、次のリセット予定、最後に取得できた時刻を、AIごとに確認できます。

[Manual / 操作マニュアル（PDF・全8ページ）](docs/AI_Usage_Manual_JA_EN.pdf) · [Technical guide / 技術解説](docs/technical-guide.md) · [Changelog / 更新履歴](#changelog--更新履歴)

> **Note / お知らせ**: Renamed from **Codex Usage / Codex 残量** to **AI Usage / 残量**. The GitHub repository URL (`codex-usage-overlay`) and executable filename (`Codex Usage.exe`) remain unchanged so existing links and startup shortcuts continue to work. / 複数AI対応に伴い表示名を **AI Usage / 残量** へ変更しました（既存リンク・自動起動ショートカット保護のため、リポジトリURLと実行ファイル名 `Codex Usage.exe` はそのまま維持しています）。

[Illustrated guide / 個別解説](https://note.com/happy_duck780/n/n98e53f17d74a)

[![AI Usage 詳細マニュアル（PDF） / Detailed User Manual PDF](docs/assets/manual-pdf-button.png)](docs/AI_Usage_Manual_JA_EN.pdf)

[**Download for Windows x64 / Windows版をダウンロード**](https://github.com/FURUYAN1234/codex-usage-overlay/releases/latest) · [Download source ZIP for Windows / Windows用ソースZIPを取得](https://github.com/FURUYAN1234/codex-usage-overlay/archive/refs/heads/main.zip) · [GitHub repository / GitHubリポジトリ](https://github.com/FURUYAN1234/codex-usage-overlay) · [Detailed Manual PDF / 詳細マニュアルPDF](docs/AI_Usage_Manual_JA_EN.pdf)

A small Windows overlay for Codex, Antigravity, Muse Code, Claude Code, and Grok Build usage limits, reset times, and Codex credit balances. Supports collapsible cards, provider reordering, a graphical dark HUD mini mode, dynamic tray percentage icons, and auto-fit window height. Switch between Japanese and English in Settings. / Codex・Antigravity・Muse Code・Claude Code・Grok Buildの利用枠の残り、リセット予定時刻、Codexのクレジット残高を小さなWindowsウィンドウでまとめて確認できます。サービス別の折りたたみ・並び替え・グラフィカルな小型HUDバー・トレイ％アイコン・自動高さフィットに対応し、設定で日本語と英語を切り替えられます。

[Third-party notices / 第三者の権利表示](docs/THIRD-PARTY-NOTICES.txt) · [kome-tts NOTICE](dist/renderer/deluxe/kome/NOTICE)

## Updating the app / アプリの更新

以下はフォルダーに展開する従来版向けです。 / The following applies to folder-based installations.

**v1.5.5以前をお使いの場合**　「設定」から旧版を終了し、[Windows版の配布ページ](https://github.com/FURUYAN1234/codex-usage-overlay/releases/latest)で最新版のZIPを取得します。空の専用フォルダーにすべて展開し、Codex Usage.exe を開きます。ショートカットは新しい展開先に合わせてください。この切り替えは一度だけです。

| 操作 | 動作 |
| --- | --- |
| 起動する | Windows x64配布版がGitHubの正式版を確認します。自動適用がONなら新版を検証して再起動します。OFFなら「更新して再起動」か「後で」を選べます。 |
| 設定 → アプリの更新を確認 | 起動後も手動で確認できます。下部の「更新」は各AIの残量を取り直すボタンです。 |
| 設定 → アプリ更新を自動適用 | v1.6.2から初期設定はON。保存済みのOFFは維持します。ONにすると次の起動時から新版を確認し、新版があれば自動でダウンロードして再起動します。いつでもOFFに戻せます。 |

更新には展開先とその親フォルダーへの書き込みが必要です。追加ファイルや書き換えがある場合は更新を見送ります。設定は別の場所に保存されます。アプリのフォルダーに個人ファイルを置かないでください。接続できない場合は現在の版を使用できます。入れ替え後に起動を確認できなければ旧版への復元を試みます。

**For v1.5.5 and earlier**, quit the old app and extract the latest Windows x64 ZIP into a new, dedicated folder once. Update your shortcuts. Starting with v1.6.0, the packaged app checks GitHub for stable releases at startup. Choose **Update** to verify and restart, or **Later** to keep working. Under **Settings**, check manually or enable **Auto-install** (on by default since v1.6.2, retaining an explicit off setting). The bottom Refresh button only updates usage. Keep the app folder unmodified and its parent writable. The updater attempts to restore the old version if the new window cannot start.

## Screenshots / 画面

![Five AI cards with sample values / 主要５AIの表示例。数値はサンプルです](docs/assets/app-screen.png)

小型では、5h（5時間）と週間の残量を通常画面と同じ精度で表示します。Antigravityはモデルグループ別、Codexはクレジット残高も表示します。リングは各サービスで最も残りが少ない枠を示します。名前にマウスを重ねると取得状況を確認できます。

Mini mode shows each available window with the same precision as the full view. Each ring shows the lowest remaining percentage for that service. Hover for details.

![AI Usage mini mode with all five providers / 主要5AIの小型表示（サンプル値）](docs/assets/mini-screen.png)

Codex and Grok Build refresh every 5 minutes, Muse Code every 10 minutes, and Antigravity every 15 minutes in parallel, while Claude updates locally in real time via Claude Code's official `statusLine` (`rate_limits`) without reading credentials or calling Anthropic APIs. Use **Refresh / 更新** to fetch immediately, **↑ / ↓** to reorder providers, **▾ / ▸** to collapse unused services, **小型** to switch to the compact ring-gauge HUD bar, **最前面 ON / OFF** to toggle always-on-top (vivid blue when ON), and **設定** for re-sign in or Claude integration settings. Standard Windows controls (`─` minimize to taskbar, `□`/`❐` maximize/restore, `×` hide to tray) are on the top-right. To exit, open **設定** → **Quit / アプリを終了** or right-click the tray icon and select **Quit / 終了**. / CodexとGrok Buildは5分ごと、Muse Codeは10分ごと、Antigravityは15分ごとに並列・独立して自動更新し、ClaudeはClaude Code公式の`statusLine`（`rate_limits`）から認証情報不使用・API通信なしのローカル連動でリアルタイム反映します。「更新」で今すぐ再取得、`↑ / ↓` で表示順の変更、`▾ / ▸` で未加入サービスの折りたたみ、`小型` でリングゲージ付きの小型HUDバーへの切替、`最前面 ON / OFF` で常に手前表示の切替（ON時は青色ハイライト）、`設定` から再ログインやClaude連携設定が行えます。右上の `─`（タスクバーへ最小化）・`□`/`❐`（最大化／元に戻す）はWindows標準仕様に準拠し、`×` でトレイに収納してもトレイアイコンやタイトルに残り％が表示されます。終了するときは「設定」またはトレイ右クリックから「終了」を選びます。

Credit balances show up to two decimal places. Hover over the number for the full value. Antigravity shows remaining percentages and reset times for each model group (such as Gemini Models and Claude and GPT models). Unsubscribed services such as Muse Code automatically collapse into a single compact row unless expanded manually. / Codexのクレジット残高は小数第2位まで表示し、数値にマウスを重ねると全桁を確認できます。Antigravityはモデルグループごと（Gemini Models、Claude and GPT models など）の5時間枠・週間枠を表示します。Muse Codeなど未契約のサービスは手動で開かない限り自動で1行に折りたたまれます。

## How it works & detailed operations guide / 仕組みと詳しい操作ガイド（図表）

### 1. Read-only quota flow & supported providers / 主要５AIの残量取得ルートと対応条件

![Five tools, displayed fields and refresh rates / 主要５AIの表示内容と更新間隔](docs/assets/guide-architecture.png)

| Service / サービス | Read-only source / 取得ルート | Auto-refresh / 自動更新 | Displayed quotas / 表示内容 | Requirements & notes / 必要条件・備考 |
| --- | --- | --- | --- | --- |
| **Codex** | `codex app-server` (`account/rateLimits/read`) | Every 5 min / 5分ごと | 5h window, weekly window, reset times, credit balance | Codex Desktop or Codex CLI signed in / ログイン済みで利用可 |
| **Antigravity** | `agy usage --json` | Every 15 min + auto-refresh on sign-in / account switch / 15分ごと＋サインイン・切替時に自動更新 | Per-model-group 5h & weekly windows (Gemini / Claude & GPT) | Google Antigravity CLI (`agy`) signed in; auto-detects sign-in/account switch via hashed `agy login --status` (or click **Refresh / 更新** for immediate update) / ログイン済みで利用可（サインイン・アカウント切替を自動検知して再取得。即時反映したい場合は「更新」ボタンも使用可） |
| **Claude** | Official Claude Code CLI `statusLine` (`rate_limits`, local cache only) | Live when using Claude Code CLI / ターミナル版 Claude Code CLI 稼働時に連動 | 5h window, weekly window, reset times | Requires terminal **Claude Code CLI v2.1.80+** on a Claude paid plan (`Pro / Max / Ultra`) with `statusLine` enabled. **Claude Desktop's regular chat UI alone does not invoke `statusLine`, and AI Usage does not open browser login or read credentials.** / ターミナル版 **Claude Code CLI（v2.1.80 以上）**＋Claude有料プラン向け（認証ファイルの読み取りなし・通常は残量の参照のみ・既存`statusLine`保護。**Claude デスクトップアプリの通常チャットだけでは更新されません**） |
| **Muse Code** | `muse usage --json` (Windows / WSL Ubuntu) | Every 10 min / 10分ごと | 5h window, weekly window, reset times | Requires Muse Code plan (auto-collapses if unsubscribed). **Meta's consumer Muse desktop app subscription is separate and currently has no public API/CLI to read remaining quota.** / Muse Code専用プラン向け（未契約時は自動折りたたみ。Museデスクトップ版のサブスク残量取得手段は現在未提供） |
| **Grok Build** | `grok usage --json` | Every 5 min and after login / 5分ごと・認証後 | Remaining plan allowance and next reset / 契約枠の残りと次のリセット | Official Grok CLI in the standard location / 公式CLIを標準の場所に導入 |

### Sign in to Grok Build / Grok Buildのはじめ方

1. Install the [official Grok CLI](https://docs.grok.com/build/overview) for Windows. The desktop app alone may not install the CLI. / Windows版の公式CLIを導入します。デスクトップアプリだけではCLIが入っていない場合があります。標準の確認先は `%USERPROFILE%\.grok\bin\grok.exe` です。
2. Expand **Grok Build** and select **Sign in to Grok Build**. Approve the account in your browser. / **Grok Build** を開いて **「Grok Buildにログイン」** を押し、ブラウザーで認証します。ログインコマンドの入力は不要です。
3. Check the plan, remaining percentage and reset time. Use **Settings** to switch accounts. / 認証後にプラン名・残り％・リセット予定が表示されます。アカウント切替は「設定」から行えます。

One Grok Build card is shown. A shared plan is counted once. A developer API key is unnecessary for this display. / Grok関連の標準表示はGrok Buildの1枚です。共通枠を二重に数えません。この表示に開発者用APIキーは不要です。

### 2. Claude Code `statusLine` setup guide (3 steps) / Claude 残量連携の3ステップ図解

![Step-by-step visual guide for Claude Code official statusLine rate limit sync / Claude Code 公式 statusLine 連携の3ステップ手順図解](docs/assets/guide-claude-statusline.png)

To comply with Anthropic's Authentication and Credential Use policy, AI Usage **never reads Claude OAuth tokens or calls Anthropic APIs directly**. Instead, it receives 5-hour and weekly quotas locally from Claude Code CLI's official `statusLine` (`rate_limits`, requires **Claude Code CLI v2.1.80+**).
- **Step 1**: Click **Auto-update Claude CLI & Restart** (if `< v2.1.80`) or **Enable Claude statusLine** inside the Claude card.
- **Step 2**: Click **Open Claude Code** (or use terminal Claude Code CLI normally). If not yet signed in, complete sign-in to your Claude paid plan (`Pro/Max/Ultra`) inside Claude Code.
- **Step 3**: On first launch only, press `↓` → `Enter` on **`Yes, I trust this folder`**, then type a short message (e.g. `hi`) and press `Enter`. As soon as Claude replies, the 5-hour & weekly remaining `%` and reset times appear automatically in AI Usage. *(Note: Claude Desktop's regular chat UI alone does not invoke `statusLine`.)*

Anthropic 公式の認証規定に準拠するため、AI Usage は Claude の認証トークンや残量 API に一切アクセスせず、**ターミナル版 Claude Code CLI（v2.1.80 以上）の公式 `statusLine`** から残量データだけをローカル受信します。
- **手順 1**: Claude カード内の **「CLIを自動更新して再起動」**（v2.1.80 未満時）または **「連携を設定」** を押します。
- **手順 2**: **「ターミナルで Claude Code を起動」** を押します（未ログインの場合は、開いた Claude Code 側の案内に従って有料プランでログインしてください。普段からターミナル版 Claude Code を使っている方は通常通り使うだけで自動更新されます）。
- **手順 3**: 黒い画面が出たら、初回のみ **`↓` キー → `Enter`** で **`Yes, I trust this folder`** を選び、入力欄に **`hi`** など一言だけ打って `Enter` を押します。返答が出た瞬間に AI Usage へ 5時間枠・週間枠％とリセット時刻が自動反映されます。（※Claude デスクトップアプリの通常チャット画面だけでは `statusLine` が動かないため更新されません。）

### 3. Quick start, buttons & display modes / 導入手順・ボタン操作・画面モード一覧

![Quick start steps, button/shortcut table and 3 display modes / 導入手順とボタン・画面モード操作ガイド](docs/assets/guide-operations.png)

| Control / 操作・ボタン | Action / 動作 | Notes / 使いどころ |
| --- | --- | --- |
| **マニュアル** (top bar or tray / 上部・トレイ) | Open the 6-page guide / 6ページの操作ガイドを開く | Bundled PDF, with GitHub fallback / 同梱PDFを優先し、見つからない場合はGitHubを開く |
| **小型** / **⤢ 展開** | Show each named service and its limits / サービス名と利用枠別の残量を表示（高さ約94px） | Collapsed providers are hidden automatically and bar width shrinks to fit / 折りたたみ中のサービスは自動で省略・幅最適化 |
| **最前面 ON / OFF** | Toggle always-on-top / 常に最前面表示を切替 | Vivid blue (`最前面 ON`) when active, muted gray (`最前面 OFF`) when off; persisted across restarts / ON時は青色ハイライトで一目で判別でき、次回起動時も維持 |
| **設定** (top bar or tray) | Re-sign in, Claude `statusLine` toggle & Quit / 設定メニュー（再ログイン・アカウント切替・Claude連携・終了） | Re-sign in for Codex / Antigravity / Muse Code anytime (Claude sign-in is handled inside Claude Code CLI) / 画面右上の **設定**（またはトレイ右クリック）からいつでも再ログイン・Claude連携解除・終了が可能 |
| **▾ / ▸** (left of service badge) | Collapse / expand a service / 任意サービスの折りたたみ・展開 | Persisted across restarts; collapsed rows still show compact `%` chips / 設定保存・折りたたみ中も％チップ表示 |
| **↑ / ↓** (top-right of card) | Reorder services / 表示順の上下入れ替え | Persisted; also controls Mini bar order and tray priority / 小型バー・トレイ優先順にも連動 |
| **Refresh / 更新** | Request a fresh reading / 最新の利用枠を取得 | Check the individual cards for progress. Pending reads are shared. / 受付後にボタンが戻ります。取得中のAIは重複起動せず、各カードで経過秒数を確認できます。 |
| **─** / **□ (`❐`)** | Standard Windows minimize & maximize/restore / Windows標準の最小化・最大化／元に戻す | `─` minimizes to the taskbar; `□`/`❐` maximizes and restores freely / `─` でタスクバーへ最小化、`□`/`❐` で最大化・復元 |
| **×** or **`Ctrl+Shift+U`** | Hide to / show from system tray / トレイへ収納・再表示 | Tray icon dynamically draws live `%` + bar; exit via **設定** or tray right-click → **Quit / 終了** / 収納中もトレイで％確認、終了は「設定」またはトレイ右クリック→終了 |

### First use of Muse Code / Muse Codeを初めて使うとき

**反映待ち**の間は、20秒後に一度だけ再照会します。通常の「更新」と自動更新では利用枠を消費しません。新しい期間の初回利用前は、Muse Codeを普段どおり使ってから「更新」を押す方法もあります。

すぐに確認したいときは、Museカードの「残量を復旧」を押します。残量を再照会し、まだ空の場合だけ確認画面が開きます。「1回送信」を選ぶと、空の作業場所から「OKとだけ返して」を送るため契約枠を使います。表示が遅れていても自動再送しません。認証切れの場合はカードのログイン操作を使います。

**Awaiting usage** means Muse has not returned usage data. Automatic checks and Refresh only read usage. Recover usage checks again, then asks before sending one fixed prompt in an empty workspace. This consumes your Muse Code allowance. No prompt is sent on cancellation or if usage is already available. There is no automatic resend.

## Recover usage / 残量を復旧

Expand the affected card. The recovery button disappears when the reading is current. Regular Refresh and scheduled checks never send prompts. / 対象カードを開きます。最新の残量が届くと復旧ボタンは消えます。通常の「更新」と定期照会でプロンプトは送信しません。

- **Network / 通信障害** — Retry just that service. If a sign-in is still needed after a second check, the sign-in button opens the official flow. / そのサービスだけ再照会します。ログイン案内のボタンでは、再確認後も認証が必要なときに公式の手順を開きます。
- **Muse Code** — Missing usage can be refreshed by one confirmed turn. / 反映待ちのときだけ、確認後に1回の利用で再取得できます。
- **Claude Code** — A managed status line with no data or a reset that has passed can be refreshed with one confirmed turn on a supported subscription. / 初回待ちやリセット後は、対応する契約とアプリ管理の連携を確認してから1回送信できます。別日の前回値には日付が付きます。
- **Confirmation / 送信前の確認** — Only “Send once” sends “OKとだけ返して” using your allowance. A terminal may ask you to trust the empty Claude recovery folder. Check the folder before accepting. Claude may keep session history. Do not send again while waiting. / 「1回送信」を選んだときだけ契約枠で「OKとだけ返して」を送ります。Claudeの端末で専用フォルダーの信頼確認が出たら、場所と中身を確認してください。履歴が残る場合があります。反映待ちの間は再送しないでください。
- **Custom setup / 独自設定** — Existing custom status lines are preserved. Follow the setup guide or use the CLI manually if verification fails. / 独自の連携は上書きしません。契約や設定を確認できないときは画面の案内に従い、通常のCLIで更新してください。

## Missing information / 取得できない情報

![One usage window and an unavailable credit balance with sample values / 利用枠が一つだけ取得でき、残高が表示できない場合の例（サンプル値）](docs/assets/availability-screen.png)

Available windows vary by account. The app shows the windows Codex and Antigravity return and displays **Unavailable / 取得不可** when a value or balance is missing. Codex and Antigravity errors are handled independently, and after a failed refresh each section keeps and labels any previously fetched values. / 取得できる利用枠はアカウントによって異なります。CodexおよびAntigravityから返った枠だけを表示し、値や残高が返らないときは「取得不可」と表示します。Codex側とAntigravity側のエラーは独立して扱い、更新に失敗したときも前回の値があれば各セクションにその旨を表示します。

**サービス起動待ち** means the Grok CLI is starting its background service. Keep the card open or use the other cards while it starts. A temporary failure triggers one retry after 20 seconds per refresh. / **サービス起動待ち** は、Grok CLIが準備中の状態です。ほかのカードはそのまま使えます。一時的な取得失敗には、手動・自動更新のたびに20秒後に1回再試行します。

A timeout can leave the last successful reading on screen. Check the timestamp and try **Refresh**. A timeout alone does not require a new sign-in. / 応答が遅いと、前回の値と取得時刻を表示する場合があります。「更新」で再試行してください。タイムアウトだけで再ログインする必要はありません。

Codex can make three attempts within one read. A temporary connection failure can trigger a separate retry after 20 seconds. Claude Code reflects the latest local session. / Codexは1回の取得中に最大3回試します。一時的な通信エラーでは20秒後に再試行する場合があります。Claude Codeの表示は直近のローカルセッションに基づきます。

## Getting started / 導入

Requires 64-bit Windows and at least one supported tool signed in: Codex Desktop/CLI, Google Antigravity CLI (`agy`), terminal Claude Code CLI **v2.1.80+** (Pro/Max/Ultra plan; note that Claude Desktop's regular chat UI alone does not invoke `statusLine`, and AI Usage never opens Claude browser login), Grok Build CLI, or Muse Code CLI (`muse` on Windows or WSL Ubuntu; note that Meta's consumer Muse desktop app subscription is a separate contract and currently provides no public API or CLI to read its remaining quota). / Windowsの64bit環境と、対応ツールのいずれかのログイン状態が必要です：Codex Desktop/CLI、Google Antigravity CLI（`agy`）、ターミナル版 Claude Code CLI **v2.1.80 以上**（Pro/Max/Ultra プラン。Claude デスクトップアプリの通常チャット単体では `statusLine` が動かないため更新されず、AI Usage からブラウザー認証も開きません）、Grok Build CLI、Muse Code CLI（WindowsまたはWSL Ubuntu上の `muse`。なおコンシューマー向けMuseデスクトップアプリのサブスクは別契約であり、現在その残量を取得する公式手段は提供されていません）。

1. Download the Windows x64 ZIP and SHA256SUMS.txt from [Releases](https://github.com/FURUYAN1234/codex-usage-overlay/releases/latest). Check the SHA-256 before opening the unsigned app. / 配布ページでWindows x64用ZIPとSHA256SUMS.txtを入手します。アプリは未署名です。入手元とSHA-256を確認してください。
2. Extract the whole ZIP and open **Codex Usage.exe**. Keep the folder together. / ZIPをすべて展開し、同じフォルダーにあるファイルを移動せずに **Codex Usage.exe** を開きます。PowerShellでコマンドを入力する必要はありません。
3. Wait for the first refresh. If a provider needs sign-in, click the sign-in button on its card (it opens your browser without a console window and refreshes automatically) or click **Refresh / 更新**. / 初回取得を待ちます。ログインが必要なサービスはカード内のログインボタンから（黒い窓を出さずにブラウザーで認証でき、完了後に自動更新されます）ログインするか、「更新」を押してください。

The executable is unsigned. This app uses your existing official sign-ins, so no manual API key input is required. / 実行ファイルは未署名です。各サービスの公式ログイン状態を利用するため、このアプリへのAPIキー手入力は不要です。

### Start at sign-in / Windowsサインイン時の起動

Create a shortcut to `Codex Usage.exe`, press Win+R, open `shell:startup`, and place the shortcut there. Remove the shortcut to disable automatic startup. / `Codex Usage.exe` のショートカットを作成し、Win＋Rで `shell:startup` を開いてその中に置きます。自動起動を解除するときはショートカットを削除します。

## Data handling / データの扱い

The packaged app requests public release metadata and selected update files from GitHub without sending account details or usage readings. / Windows配布版は更新確認のためGitHubに接続します。AIのアカウント情報・残量・ログイン情報は更新要求に含めません。

If the display process stops, the app attempts to reload it. A small local lifecycle log records event times, version, process ID and exit categories. / 表示処理が異常終了すると、画面の再読み込みを試みます。起動や終了の時刻・版・プロセス番号・終了区分は端末内の小さなログに記録します。画面が見えない場合はトレイから再表示し、アイコンもなければアプリを起動し直してください。

The app reads usage metadata strictly in read-only mode: Codex `app-server` (`account/rateLimits/read`), Antigravity (`agy usage --json`), Muse Code (`muse usage --json`), Grok Build (`grok usage --json`), and Claude Code's official `statusLine` `rate_limits` via a local cache file (`%LOCALAPPDATA%\codex-usage-overlay\claude-rate-limits.json`). AI Usage never reads `~/.claude/.credentials.json` and never calls Anthropic APIs directly; existing custom `statusLine` settings in `~/.claude/settings.json` are never overwritten. Only normalized remaining percentages, reset times, plan tier labels, and Codex credit balances pass to the renderer; credentials, OAuth tokens, conversation logs, and raw backend errors are never exposed. / 各サービスの残量は読み取り専用でのみ取得します（Codex `account/rateLimits/read`、Antigravity `agy usage --json`、Muse Code `muse usage --json`、Grok Build `grok usage --json`、Claude Code 公式 `statusLine` の `rate_limits` ローカルキャッシュ）。Claude の認証ファイル（`~/.claude/.credentials.json`）の読み込みや Anthropic API への直接送信は一切行わず、`~/.claude/settings.json` に既存の独自 `statusLine` がある場合も上書きしません。整形済みの残り％・リセット時刻・プラン名・Codexクレジット残高だけを画面へ渡し、認証情報・トークン・会話ログ・生のエラー文面は一切画面へ渡しません。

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
python scripts/verify_package.py verify release-build/CodexUsage-v1.7.7-windows-x64.zip
```

The verifier compares the extracted files against the internal SHA-256 manifest. / 検証スクリプトは、ZIPを展開して同梱のSHA-256マニフェストと照合します。

## Changelog / 更新履歴

- **v1.7.7 (2026-12-29)** — Deluxe dashboard, Calendar, optional voice alerts, hardware readings and local timeline. / デラックス表示、カレンダー、音声アラーム、PC計測、診断タイムラインを追加しました。
- **v1.6.4 (2026-12-29)** — Recover individual providers and identify expired Claude readings. / 各サービスの復旧操作とClaudeの期限切れ表示を追加しました。
- **v1.6.3 (2026-12-29)** — Add optional Muse Code recovery for a missing usage window. / Museが反映待ちのときに、確認後に1回だけ利用して再取得する操作を追加しました。
- **v1.6.2 (2026-12-28)** — Enable automatic installation at startup when no preference is saved. / 設定が未保存の場合は起動時の自動適用を有効にしました。
- **v1.6.1 (2026-12-28)** — Show names and all usage windows in mini mode, preserving fractional percentages. / 小型表示でサービス名と各枠の残量を表示し、99.9%が100%になる丸めを修正。
- **v1.6.0 (2026-12-28)** — Stable release checks at startup, optional automatic installation and rollback for portable Windows packages. / 起動時の新版確認、選択式の自動適用、起動失敗時の復元処理を追加しました。
- **v1.5.5 (2026-12-28)** — Distinguishes missing first-use data from expired sign-in, handles delayed helpers and tries to restore the window after a renderer failure. / Muse Codeの初回反映待ちと認証切れを区別し、取得処理の遅延時の案内と画面の復帰処理を改善しました。
- **v1.5.4 (2026-12-28)** — Grok Build now shows service startup delays and retries each failed refresh once on temporary errors. / Grok Buildのサービス起動待ちを表示し、手動・自動更新のたびに一時エラーを1回再試行します。
- **v1.5.3 (2026-12-28)** — Clarified what to do after a failed retry and removed an inaccessible developer link. / 再試行が失敗したときの案内を修正し、一般公開されていない開発者向けリンクを外しました。
- **v1.5.2 (2026-12-28)** — Added Grok Build as the fifth service, browser sign-in, independent progress indicators, a bounded waiting time and automatic recovery for transient failures. The top bar shows the running version and a Manual button. / 5つ目のGrok Buildに対応。ブラウザー認証、各AIの進捗表示、待ち時間の上限、一時エラー時の再試行を追加しました。左上に実行中の版を表示し、「PDF」を「マニュアル」に変更しました。

- **v1.4.2 (2026-12-26)**: Added automatic sign-in & account-switch detection and auto-refresh for Antigravity (and post-sign-in / window-focus recovery for Codex and Muse Code) without reading credential contents or exposing emails: watches Antigravity session path events, hashes read-only `agy login --status` output in memory to detect sign-in or account changes immediately (plus 15s polling while signed out / in error and window-focus return check), and triggers refresh even on non-zero login exit or post-browser cancel. Updated UI prompts, README, and PDF manual accordingly. / Antigravity でのサインイン完了やアカウント切替のあと手動で「更新」を押さなくても自動で残量が反映されるよう自動検知・自動再取得を追加しました（認証ファイルの中身やメールアドレスは一切読み取らず・表示せず、セッション更新監視＋読み取り専用 `agy login --status` のハッシュ変化検知＋未ログイン／エラー中15秒監視＋ウィンドウ復帰時自動チェック＋アプリ内再ログイン終了後の確実な追従再取得を実装。Codex / Muse もエラー時の復帰自動更新に対応）。画面案内・README・PDFマニュアルにも記載を反映しています。
- **v1.4.1 (2026-12-26)**: Replaced Claude's direct OAuth credential reading and `api.anthropic.com/api/oauth/usage` polling with Claude Code CLI's official `statusLine` (`rate_limits`, v2.1.80+) local integration to comply with Anthropic's authentication and credential use policy. Removed Claude credential access, Anthropic API requests, and Claude auth intermediation completely; added a local statusLine helper, safe opt-in setup/disable controls preserving existing `statusLine`/`hooks`, one-click Claude CLI auto-update & restart, real-time file watching, in-app **設定** menu (and tray submenu) for Codex/Antigravity/Muse Code **Re-sign in / 再ログイン**, vivid **最前面 ON / OFF** indicator, standard Windows **─** (minimize) / **□** (maximize/restore) controls, a 4-page Japanese PDF manual (`docs/AI_Usage_Manual_JA_EN.pdf`) with dedicated header **PDF** button and README button, and compliance regression tests. / Anthropic公式の認証規定に準拠するため、Claudeの認証トークン直接読み込みおよび残量APIの15分ポーリングを完全に廃止し、Claude Code CLI（v2.1.80以上）公式の`statusLine`（`rate_limits`）による完全ローカル連携へ切り替えました。認証情報アクセスとAnthropic API直接送信を削除し、既存の独自`statusLine`や`hooks`を保護する安全な連携設定／解除、ワンクリックのClaude CLI自動更新＆再起動、ローカルキャッシュのリアルタイム監視、画面右上の「設定」メニュー（およびトレイ）からのCodex/Antigravity/Muse Code再ログイン機能、一目で判別できる「最前面 ON / OFF」表示、Windows標準仕様の最小化（`─`）・最大化／復元（`□`/`❐`）ボタン、ヘッダーの「PDF」ボタン付きの4ページ詳細マニュアルPDF、規約準拠の回帰テストを追加しています。
- **v1.4.0 (2026-12-25)**: Added Muse Code (`muse usage --json`) and Claude Code (Pro/Max/Ultra OAuth usage API) monitoring alongside Codex and Antigravity; added per-provider collapse (with auto-collapse for unsubscribed Muse Code), provider reordering (`↑/↓`), graphical dark HUD Mini mode with SVG ring gauges and dual progress bars, auto-fit window height with content max-height cap, dynamic tray `%` badge icon and taskbar `%` title, and windowless browser sign-in flow. / Codex・Antigravityに加えてMuse Code（`muse usage --json`）とClaude Code（Pro/Max/Ultra 公式OAuth残量API）に対応しました。サービス別折りたたみ（Muse Code未契約時の自動折りたたみ付き）、表示順の並び替え（`↑/↓`）、SVGリングゲージと2段メーター付きのダークHUD小型モード、中身に合わせた高さ自動フィット＆上限制御、トレイの動的％アイコンとタスクバー％タイトル、黒い窓を出さないブラウザーログイン機能を追加しています。
- **v1.3.0 (2026-12-25)**: Added Antigravity quota monitoring (`agy usage --json`) alongside Codex in a single bilingual window, with parallel independent refresh (Codex every 5 min, Antigravity every 15 min, plus manual refresh), per-provider stale-value fallback, and read-only transport safeguards. / Codexに加えてAntigravityの残量表示（`agy usage --json`）を1画面に統合しました。Codex・Grok Build（5分）とAntigravity（15分）の並列・独立更新、手動更新、片側失敗時の前回値保持、読み取り専用境界を追加しています。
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


### FURU Terminal Tidy / Windowsの補助窓を整理

Keep quiet helper consoles in the notification area while jobs continue. / 実行中の処理を止めずに、静かな補助窓を通知領域に収納できます。

[GitHub](https://github.com/FURUYAN1234/furu-terminal-tidy) · [Guide and experiment / 使い方と実験](https://note.com/happy_duck780/n/n77bd4ec04e70)

## 診断・MCP / Diagnostics and MCP

デラックスの「設定」上部に「コンソール表示」と「診断・MCP」があります。「表示 8/8」からも同じ8項目を選べます。設定の中で選んだ場合は、設定側も「確定」で保存します。×は取消です。

- **診断ログ**は初期オフ。記録を有効にすると、デラックス表示中に15秒間隔でPC負荷、VRAM、メモリ、温度、ディスク・通信の速度、AI実行件数、残量、ローカルAIの接続状況などを保存します。取得の失敗・復帰、スリープと復帰も記録します。保存先は「保存先を開く」で確認できます。日別のJSON Lines形式で、直近7日分（UTC）を保持します。古い日付のログは次回起動・記録時に整理します。記録を止めても既存の履歴はすぐに消えません。
- **障害時のレポート**でPCの現地時刻を入力すると前後5分、未入力なら直近10分をコピーします。履歴には予定・プロンプト・読み上げ内容・アカウント名・キーを含めません。データのない箇所は null、時刻はUnixミリ秒です。数値は直近の取得値です。障害の断定はできません。必要に応じてWindowsのイベントログと照合してください。共有前に内容を確認してください。
- **MCP接続**も初期オフ。通常利用や記録だけなら不要です。オンにして確定し、再度「診断・MCP」を開いて接続設定をコピーします。認証キーを含むためチャットに貼らず、信頼するローカルAIクライアントのMCP設定に登録します。Streamable HTTPのURLとAuthorizationヘッダーに対応するクライアントが必要です。TCP 17643のループバックで待機します。デラックスを閉じるか許可をオフにして確定すると読み取りを停止します。アプリから外部AIへの自動送信はありません。接続先のAIが取得結果をどう扱うかは、そのクライアントの設定にも依存します。
- ツールは現在値の \`ai_usage_status\` と記録中に限り公開する \`ai_usage_history\` です。後者には任意で \`at\` にタイムゾーン付きの日時を指定できます。例は \`2026-12-29T21:00:00+09:00\` です。アプリやPCの操作はできません。

In Deluxe, open Settings → Visible panels or use Panels in the header. Apply changes in Settings to keep them. Diagnostics & MCP has independent controls, both off by default.

- Recording stores only selected hardware and usage counters, availability, errors and recovery while Deluxe is open. Samples are taken every 15 seconds. Open the log folder for daily JSON Lines files covering seven UTC days. Disabling recording does not immediately erase saved history. Event titles, prompts, spoken text, accounts and keys are excluded.
- Enter local PC time to copy a ten-minute window around an incident. Leave blank for the last ten minutes. Unix timestamps are in milliseconds. Null means unavailable. Readings can lag and gaps do not establish the cause of a crash. Review the report before sharing.
- To enable read-only MCP, allow access, apply, reopen the dialog and copy the configuration into a trusted local client supporting Streamable HTTP and the Authorization header. It includes a private key. Never paste it into chat. The server listens on loopback port 17643 while Deluxe is open and enabled. Clients decide when to request data and how they process it. Disable access and apply to stop it. No automatic uploads.
- \`ai_usage_status\` returns readings. \`ai_usage_history\` needs recording enabled and accepts optional ISO date-time \`at\` with a UTC offset. Neither tool controls the PC or changes settings.

### 時系列で見る / Timeline

「診断・MCP」→「時系列で見る」でPC負荷とAIの実行件数を並べて確認できます。「変化のみ」「要確認」で絞り込めます。空きRAM・VRAMが512 MiBを下回った時刻、応答の途切れ、24時間の失敗件数の増加などは調査の目安です。レポートとMCPにも同じ変化を含めます。10分間に64件を超える場合は直近64件を表示し、全件は保存先で確認できます。

Open Diagnostics & MCP → Timeline to compare PC load and AI job counts. Changes and Review focus on events such as free RAM or VRAM below 512 MiB, lost responses or increased failure counts. Reports and MCP include the same markers. Windows with more than 64 entries show the latest 64. Open the log folder for the full record.
