# AI Usage デラックス v1.8.9　操作ガイド / Manual

## はじめに / Getting started

### 画面の切り替え / Display modes

左の小型・標準・デラックスで切り替えます。水色が現在のモードです。小型は残量の一覧、標準は利用枠の比較とカード操作、デラックスは全画面での監視に向いています。

Choose Mini, Standard or Deluxe on the left. Cyan indicates the current mode. Use Mini for a quick check, Standard for comparing quotas and card actions, and Deluxe for full-screen monitoring.

### 共通の操作 / Shared controls

右のベルはアラーム、丸い矢印は更新、本のアイコンはマニュアルです。設定の「言語」で3画面の表示を一緒に切り替えます。小型・標準の歯車から共通の別ウィンドウ「接続・アカウント設定」を開けます。

The bell opens Alarms, the circular arrow refreshes data and the book opens this guide. Settings → Language changes all three modes. The gear in Mini and Standard opens the shared Connections & accounts window.

### 全画面・終了 / Full screen and exit

デラックスは1980×1080以上の横長画面を想定しています。モニターのアイコンで表示先を選びます。Escで全画面を解除、F11で切り替えます。−で収納し、トレイの終了でアプリを閉じます。

Deluxe is designed for landscape screens of 1980×1080 or larger. Use the monitor to select a display. Esc leaves full screen and F11 toggles it. The minus button hides the app. Choose Quit in the tray to exit.

### Windows版の起動 / Windows startup

Windows x64用のAI UsageのEXEをダブルクリックします。展開中は少しお待ちください。バッチ操作や音声の追加ダウンロードは不要です。

Double-click the AI Usage EXE for Windows x64 and allow time for extraction. No batch file or separate voice download is needed.

## AI合議 / AI Council

### AI合議を開く / Open AI Council

小型・標準・デラックスの「AI合議」で別窓を開きます。初期選択はクラウドのみ。「全員」「クラウドのみ」「ローカルのみ」「解除」と個別のチェックで2つ以上を選びます。足りなければ各ツールにログインするか、ローカルモデルを起動して「再検出」。

Open AI Council in a separate window from Mini, Standard or Deluxe. Only cloud AIs start selected. Use Select all, Cloud only, Local only, None or individual checkboxes to choose at least two. Sign in to the tools or start local models, then press Refresh if needed.

### 質問と送信先 / Question and recipients

入力は最大10,000文字。「音声入力」はWindowsの日本語認識を使います。文字と宛先を確認し「合議を開始」。選んだAIに質問を送り、発言者名を伏せた案を共有します。評価は議長にも渡ります。秘密は入力しないでください。

Enter up to 10,000 characters or dictate in Japanese using Windows. Check the text and recipients before Start council. Selected AIs receive the question and compare unattributed proposals. The chair also receives reviews. Keep secrets out.

### 採決と利用枠 / Votes and usage

独立回答、相互評価、総合回答の順です。回答または評価が2件未満なら次に進みません。得票と理由を確認します。複数回の送信で利用枠を消費し、契約により費用や提供元の履歴が発生します。「中止」でも送信済み分は戻りません。

Check the individual answers, reviews and votes, then the synthesis. Each of the first two stages needs two responses. Multiple requests can use quota, incur charges and leave provider records. Stop cannot retract sent requests.

### 聞く・入力に戻る / Listen or start over

「読み上げ」をONにするとAI別に声を割り当て、再生位置を追います。速度は1～2.5倍。スクロール後は「読上位置へ」。結果の「クリア」で入力に戻ります。

Read aloud assigns voices by AI and follows playback at 1× to 2.5×. After scrolling, press Follow voice. Press Clear on the results to return to input.

### 議事録の出力 / Copy, save or print

「コピー・保存・印刷」で総合回答、独立回答、相互評価・採決、全文のいずれかを押してコピー。TXT・JSON保存と印刷は全文が対象です。質問・AI名も含みます。

Choose a section to copy the summary, individual answers, reviews and votes, or everything. TXT, JSON and print include the full transcript with your question and AI names.

### 合議の履歴 / Council history

自動保存は初期OFF。「履歴」で「今回の合議を保存」。記録を開くと質問を再利用できます。「全履歴をJSON保存」で一括出力。「削除」を押して確認すると、その記録をPCから消せます。書き出したファイルや提供元の記録は残ります。

Auto-save is off by default. In History, save the current session, open a record to reuse its question or export all records as JSON. Confirm Delete to remove one local record. Exported files and provider records remain.

## 設定と配置 / Settings and layout

### 確定と取消 / Apply or cancel

設定は右上の歯車ボタン、またはCtrl＋, で開きます。小型・標準は共通の別ウィンドウ「接続・アカウント設定」が開き、表示モード・位置・サイズ・最前面を保ったまま操作できます。「確定」で保存し、「キャンセル」・×（またはEsc）で閉じます。

Open Settings from the gear button or press Ctrl + comma. Mini and Standard open the shared Connections & accounts window while keeping the view mode, position, size and Always on top. Apply saves changes; Cancel, × or Esc discards edits and closes.

### ショートカット / Shortcuts

Windows配布版の「設定」→「ショートカット」でデスクトップとスタートアップを個別に「作成」「この版に切替」「削除」。即時反映です。スタートアップを削除するとサインイン時の起動が止まり、本体と履歴は残ります。

In the Windows build, go to Settings → Shortcuts. Create, switch or remove Desktop and Startup links separately. Changes apply immediately. Removing Startup stops launch at sign-in and keeps the app and history.

### 新版への切り替え / Switch versions

どちらも起動時と6時間ごとに新版を確認。「更新して再起動」で取得・検証・再起動します。「後で」を選んだら「設定」→「アプリの更新を確認」。合議中や認証中は保留します。

Both builds check at startup and every six hours. Choose Update to download, verify and restart, or Later to check again in Settings. Updates wait during Council and sign-in.

### 配色と言語 / Appearance and language

自動はWindowsのライト・ダーク設定に追従します。配色と表示言語は3モード共通です。固定する場合はライトかダークを選びます。

Auto follows Windows. Choose Light or Dark to override it. Appearance and language apply across all three modes.

### 表示の整理 / Arrange panels

見出しを別のパネルにドラッグして位置を交換します。矢印で非表示にし、上の「表示」でチェックして確定すると戻せます。矢印にフォーカスしてAlt＋左右でも移動できます。設定の「配置をリセット」→「確定」で元に戻します。

Drag a heading onto another panel to swap them. Hide with the chevron. Restore via Panels → check → Apply. Focus the chevron and press Alt + Left or Right to move. Use Settings → Reset layout → Apply to restore defaults.

### Google アカウント / Google account

Antigravityと同じGoogleアカウントを使えます。予定の読み取りにはCodex側で別途Googleカレンダーの連携を許可します。接続済みなら再入力は不要です。予定以外は未接続でも使えます。

You can use the Google account used for Antigravity. Authorize Google Calendar separately in Codex. Connected users need no new sign-in. Other features work without Calendar.

## 予約と電源 / Scheduling and power

### 次の通知 / Next alert

デラックスの時計の横に、最も早い予約の時刻と残り時間を表示します。押すと一覧が開きます。タイマーと再通知も対象です。

The Deluxe clock shows the next alert and countdown. Click to open the list. Timers and snoozed alarms are included.

### 指定日と祝日 / Dates and holidays

「指定日に1回」で未来の日時を選びます。日本の祝日を除外すると、毎日・月〜金・次の1回は次の対象日に鳴ります。収録は2027年まで。タイマーは除外しません。

Choose On a date for a future alert. Skip Japanese holidays moves recurring and next-time alarms to an eligible day. Coverage ends in 2027. Timers are unaffected.

### 再生と再通知 / Playback and snooze

「声を聴く」は入力文を再生し、再度押すと止まります。「セットで試聴」は音と声を1回確認できます。順序と回数は予約ごとに選択。再通知は1・3・5・10・15・30分です。

Hear voice reads your text. Press again to stop. Preview alert plays one cycle. Choose an order, repeat count and snooze interval of 1, 3, 5, 10, 15 or 30 minutes per alert.

### スリープ抑止 / Keep awake

初期値はオフ。設定から予約中のみ、または起動中は画面も消さない設定を選び、確定します。手動スリープ・電源断・終了中は通知できません。

Off by default. Choose to keep the PC awake for alarms or keep the display on while running. Apply to save. Alerts cannot run during manual sleep, shutdown or after exit.

## 時計と予定 / Clock and calendar

### タイムゾーン / Time zone

時計横の地域表示、または設定から変更します。初期値はPCと同じです。時計、予定、利用枠の更新とアラームが選択した地域に従います。夏時間も反映します。

Use the time zone beside the clock or open Settings. The default follows your PC. The clock, events, quota timestamps and alarms follow the selected region, including daylight saving time.

### 日付と時刻 / Formats

設定で西暦・和暦、日英の曜日、12時間制・24時間制を個別に選べます。表示言語を変えてもこの設定は残ります。

Set Gregorian or Japanese era years, Japanese or English weekdays and a 12 or 24-hour clock independently. Language changes preserve these choices.

### Google カレンダー / Google Calendar

登録済みのCodex連携からメイン予定表の先月・今月・来月を読み取ります。右に今日と明日の予定を表示します。青い点は予定のある日です。日付を選ぶとその日と翌日に切り替わり、「今日」で戻ります。予定名は初期状態で表示され、目のボタンで隠せます。

The existing Codex connection reads the previous, current and next months from your primary calendar. The right panel shows today and tomorrow. Choose a date for that day and the next. Select Today to return. Cyan dots mark events. Titles are visible by default. The eye control hides them.

### 日本の祝日 / Japanese holidays

◆は日本の祝日と休日です。日付を押すと名称が出ます。内閣府の1955〜2027年の公表分を収録しています。予定の同期がなくても利用できます。

Diamonds mark Japanese holidays, including substitute holidays. Select one to see its name. Cabinet Office data covers 1955–2027 and works offline.

## アラーム / Alarms

### 登録 / Set an alarm

ベルを押して時刻と繰り返しを選び、必要ならラベルを入れます。繰り返しは1回・毎日・月〜金です。次の該当時刻から鳴ります。タイマーは時・分・秒を指定して「開始」。合計24件までです。

Use the bell to select a time, recurrence and optional label. Choose Once, Daily or Mon–Fri. The next matching time is used. For a timer, enter hours, minutes and seconds, then Start. Limit of 24 combined.

### 音声と試聴 / Sound and voice

「声を聴く」は声だけ、下の▶は通知音と声を矢印の順に1回再生します。試聴では登録されません。「追加」または「開始」で予約します。

Hear voice previews speech alone. The lower ▶ plays the tone and voice once in the displayed order. Previewing saves nothing. Choose Add or Start to schedule.

### 通知 / Notification

時刻になると中央のCGの色が変わり通知が開きます。停止または5分後に再通知を押します。再生は1回・3回・停止までから選びます。スリープやアプリ終了中は発報しません。

At the scheduled time, the orb changes color and a notification opens. Choose Stop or Snooze 5 min. Choose once, three times or until stopped. The app cannot alert while closed or while the PC sleeps.

### 音声合成 / Speech synthesis

内蔵のkome（3種類は同じ声）と、このPCにあるWindowsの日本語音声から選びます。「声を聴く」で比較できます。選んだ声が使えない場合は画面でお知らせします。

Choose bundled kome (three sizes of one voice) or an installed Japanese Windows voice. Compare with Hear voice. If a voice becomes unavailable, an error appears on screen.

## 数値の見方 / Understanding readings

### 利用枠 / Quotas

残り20%未満を警告色で示します。AIの行（タッチはアイコン）を上下にドラッグし、挿入線で離すと全モードに順序を保存します。Escで中止。クリックで取得元、リセット時刻、上下ボタンを表示します。15分以上前の値は外し、T3からの補完値に印を付けます。

Quotas below 20% use a warning color. Drag an AI row (on touch, its icon) to the line to save the order across modes. Esc cancels. Click for source, reset time and Up/Down controls. Readings older than 15 minutes are omitted. T3 fallback readings are labeled.

### 実行履歴 / Activity

直近24時間に開始したT3処理を集計します。完了率は完了÷（完了＋失敗）です。中央値とP95は完了処理の所要時間で、ツールや入力待ちも含みます。

Runs started in the last 24 hours are counted. Success is completions divided by completions plus failures. Median and P95 include tools and waiting time for completed runs.

### トークン / Tokens

T3の7日分はUTC基準です。キャッシュ込み・除外は日別とモデル別の双方に適用されます。取得できない集計元は含みません。請求額への換算は行いません。

The seven-day T3 window uses UTC. The cache switch affects daily and model totals. Unavailable sources are excluded. Counts are not converted to billing amounts.

### PC情報 / PC telemetry

グラフの下に温度、電力、通信量などを表示します。「全項目」でグラフと4つの表を一覧表示。広い画面では右側が2段に広がります。「標準に戻す」で元の配置に戻ります。GPUの元値が整数のとき小数部は00です。Strataはローカル接続状態を表示します。

See temperature, power and traffic below the graphs. All sensors combines graphs and four tables across two rows on wide screens. Select Restore layout to return. Integer GPU readings end in .00. Strata reports local connectivity.

## 接続と管理 / Accounts and support

### 再ログイン / Sign in again

小型・標準の歯車、またはデラックスの設定内「接続・アカウント設定」から共通の別ウィンドウを開きます。表示モード・位置・サイズ・最前面やデラックスの診断を保ったまま、既存の項目・認証方式で再ログインでき、完了後は従来通り自動更新されます。Grok Buildも同じ入口です。「確定」「キャンセル」「×」で閉じます。

Open the shared Connections & accounts window from the gear in Mini or Standard, or from Settings → Connections & accounts in Deluxe. View mode, position, size, Always on top and Deluxe diagnostics stay intact. Existing options, official sign-in flows (including Grok Build) and automatic refresh after sign-in remain unchanged. Close with Apply, Cancel or ×.

### Claude Code / Claude Code

ターミナル版CLIのstatusLineから取得します。設定で連携を選んでからCLIで利用します。既存のカスタム設定があるときは案内に従って連携コードを組み込みます。

Usage comes from the terminal CLI statusLine. Enable the integration and use Claude Code. If you have a custom statusLine, follow the in-app instructions to integrate the snippet.

### データの更新 / Data updates

更新ボタンで残量と予定を再取得できます。反映待ちの場合は提供元の通知を確認します。デラックスの予定とトークンは約5分ごと、PCは約2.5秒、通信量とドライブは約10秒ごとに取得します。

Refresh requests new values. Pending means the provider has not reported data yet. Deluxe refreshes events and tokens about every five minutes, PC sensors every 2.5 seconds and drives and network about every 10 seconds.

### 出典・ライセンス / Sources and licenses

内閣府「国民の祝日」CSVを加工。kome-ttsはApache License 2.0。ライセンスと帰属は同梱のdocs/kome-ttsに収録しています。

Adapted from the Cabinet Office holiday CSV. The bundled kome-tts engine is under Apache License 2.0. See docs/kome-tts for notices and licenses.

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

## 障害の前後を調べる / Investigating a slowdown

デラックスの「設定」→「診断・MCP」で「診断ログを記録」をオンにして「確定」。もう一度同じ画面を開き「時系列で見る」を押すと、直近10分の記録を確認できます。日時を選ぶとPCの現地時刻で前後5分を表示します。「変化のみ」「要確認」で絞り込めます。記録は初期状態でオフです。開始前の状況は復元できません。MCP接続は不要です。

In Deluxe, open Settings → Diagnostics & MCP, enable diagnostic logging and apply. Reopen the panel and open the timeline. Inspect the last ten minutes or select a PC-local time for five minutes on either side. Filter by changes or warnings. Recording starts only after opt-in. MCP access is optional.

[Stratum](https://github.com/foxn2000/stratum) を参考にしたのは、変化を時系列でたどる考え方です。AI Usage 自身がPCで取得した数値を使う独自実装です。Stratumのコードや素材は含みません。中央の「Strata」は別のローカルサービスです。

Stratum inspired the idea of reviewing changes over time. AI Usage uses its own implementation and local measurements. No Stratum code or assets are included. The Strata indicator refers to a separate local service.

## Windows版の選び方 / Choose a build

迷ったら単体EXEをダブルクリックします。ファイル一式を管理する方はフォルダー版ZIPを「すべて展開」して Codex Usage.exe を開きます。機能は共通です。

Double-click the standalone EXE, or extract the folder ZIP and open Codex Usage.exe. Both have the same features.

単体EXEの起動時に警告が何度も出る場合は、一時展開しないフォルダー版も選べます。どちらも未署名です。配布元とSHA-256を確認し、警告の内容が分からない場合は実行しないでください。

For repeated alerts, consider the folder build, which avoids extraction on every launch. Both builds are unsigned. Check the source and SHA-256 and stop if a warning is unclear.
