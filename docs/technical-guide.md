# AI Usage v1.8.9 · Technical guide / 技術解説

## 1.8.9 · 3つの表示モードから開くAI合議 / One AI Council window across modes

小型と標準のボタンは、デラックスと同じ合議ウィンドウを呼び出します。すでに開いているときはその窓を前面に戻すため、入力中の質問や進行中の合議を維持できます。ボタンを押しただけでは質問を送信しません。

Mini and Standard use the same Council window as Deluxe. Pressing the button again brings the existing window forward, preserving a draft or an active discussion. Opening the window does not send the question.

### 更新と復元 / Updates and recovery

どちらの形式でも、正式版のファイル名、配布元、サイズ、SHA-256を照合します。単体EXEでは一時展開されたプロセスと元の起動ファイルを区別し、両方の終了を待って元のパスのEXEを差し替えます。フォルダー版では展開したファイルの一覧とハッシュも確認します。起動した版とプロセスを確認できない場合は旧版の復元を試みます。

Both editions validate the release asset name, origin, size and SHA-256. The standalone update waits for the extracted process and its launcher to exit before replacing the original EXE. Folder updates also check the unpacked inventory. The helper attempts rollback if startup verification fails.

## 1.8.8 · 標準モードの配色 / Standard mode colors

ダーク表示では標準モードの利用枠、取得状況、折りたたみ時の残量に暗い背景を指定します。検証時は通常、エラー、折りたたみの各状態で、ライトとダークの両方について描画後の文字色と背景色を取得し、コントラスト比が4.5対1以上かを確認します。

Standard mode uses dark surfaces for quota cards, status labels and collapsed values in the dark theme. Verification checks rendered text against its background in both themes, including error and collapsed states, with a minimum contrast ratio of 4.5 to 1.

## 1.8.7 · 表示順の保存 / Saving the display order

デラックスの利用枠では、ポインターが6ピクセル移動するとドラッグを開始します。各行の中央を基準に挿入位置を示し、離したときにAIのIDと移動先を一度だけ送ります。メインプロセスはIDと位置を検査し、既存の上下ボタンと同じ設定 `ui.providerOrder` に保存します。押下中に届く残量は最新値を保持し、操作終了後にまとめて描画します。

Deluxe starts a drag after six pixels of movement. Row midpoints determine the insertion line. On drop the main process validates the provider ID and destination, then writes the same `ui.providerOrder` used by the arrow buttons. While a row is pressed, readings continue to update in memory. Rendering resumes with the latest values after release or cancellation.

## Deluxe data flow / デラックス表示の取得経路

The normal view and Deluxe share provider readings and provider order. Optional readings run while Deluxe is open. T3 daily totals use UTC and exclude reasoning as a separate addend. The activity reader uses a read-only SQLite connection through system Node.js 22. Google Calendar reads only the primary calendar via the existing Codex connector. / 残量と表示順は本体で共有し、追加計測はデラックスを閉じると停止します。T3の日別集計はUTCで、推論分は出力に含まれるため別加算しません。実行状況はシステムのNode.js 22からSQLiteを読み取り専用で照会します。Google予定はCodexの既存接続でメイン予定表だけを読み取ります。

[デラックス表示の操作と集計範囲](deluxe.md)


## What “remaining” measures / 残り枠の定義

Each quota is relative to its own service and time window. Comparing two percentages does not compare token counts. / 残り％は各サービスの時間枠を基準とした割合です。同じ50％でも利用可能なトークン数は異なります。

![Data sources / 取得元と更新間隔](assets/guide-architecture.png)

Grok CLI supplies the amount used. For a finite value from 0 to 100, the adapter subtracts that value from 100. Missing values stay unknown. Reset timestamps are converted to local time. / Grok CLIの使用率が0〜100の有限値なら、100から引いて残り枠に換算します。欠損値は不明のまま扱い、リセット予定は現地時間に変換します。

## Mini mode / 小型表示

The compact bar uses the same window labels, remaining percentages and number formatting as the full view. The ring tracks the lowest percentage within each service. / 小型表示も通常画面と同じ利用枠を参照し、残量を小数第1位まで表示します。5hは5時間枠、週間は週間枠です。リングはそのサービス内で残りが最も少ない枠を示します。

## Concurrent updates / 更新処理

The main process keeps a separate in-flight request for each provider. A second click reuses the active read. The renderer releases the button after 1.2 seconds and shows the elapsed wait on the relevant card after five seconds. / メインプロセスは各AIにつき取得処理を１件だけ管理します。再度押した場合は進行中の取得を共有します。更新受付から1.2秒でボタンを戻し、5秒を過ぎたカードに経過秒数を表示します。

A failed read preserves available prior readings with their original times. A Grok login invalidates any pending result from the previous account. The Grok reader waits up to 90 seconds. On a service startup warning it allows up to 165 seconds from launch for the first attempt. A transient failure schedules one retry after 20 seconds, capped at 90 seconds. / 一時的な取得失敗では前回の数値と時刻を保持します。Grokの再認証時はそれまでのアカウントの処理結果を無効にします。Grokの待機は通常90秒までです。初回にサービスの起動待ちを検出した場合は起動から最大165秒まで待ちます。一時エラーでは20秒後に1回、最大90秒で再試行します。

## Muse Code and window recovery / Muse Codeと画面の復帰

When the CLI reports server_sent_no_usage, the card shows Awaiting usage and retries once after 20 seconds. A timed-out WSL probe is distinct from a missing command. / 初回の利用枠が返らない場合は「反映待ち」と表示し、20秒後に一度だけ再試行します。WSLの応答遅延とCLI未導入を区別します。

The optional Muse turn requires server_sent_no_usage. It checks usage before and after confirmation, allows one model turn and never retries the prompt. / Museの1回送信は反映待ち専用です。確認の前後に残量を照会し、必要なときだけ契約枠を使います。Windowsのmuse.exeとWSL Ubuntuに対応します。APIキーの優先指定がある環境では送信せず、結果が不明なときも自動再送しません。

A renderer failure triggers a reload with a 30-second guard against repeated failures. The local lifecycle log omits account data and command output. / 表示プロセスが停止すると再読み込みを試み、30秒以内の連続復旧を抑制します。ローカルの起動・終了ログにはアカウントやコマンド出力を含めません。

## Recovery checks / 復旧時の判定

Only a provider id crosses the recovery IPC boundary. The main process rechecks that provider and rejects healthy or busy cards. Network retries are read-only. Login recovery uses the existing official CLI login. / 復旧ボタンからは対象の識別子だけを渡し、正常時と処理中の操作は受け付けません。通信障害では残量を再照会し、認証が必要なら既存の公式ログインを使います。

For Claude, a missing first result or an expired window enables the optional turn. The app checks the managed helper and the first-party Pro, Max or Ultra account before and after confirmation. The Windows CLI runs interactively with tools disabled. Only a new statusLine reading confirms recovery. / Claudeでは初回待ちか期限切れのときに1回送信を案内します。確認の前後に連携ヘルパーと公式契約を照合し、空の専用フォルダーからツールを無効にした対話端末を開きます。端末起動後、実際の残量通知を待ちます。独自設定の上書きや自動再送はしません。

## Portable updates / Windows版の更新

The packaged app requests public stable release metadata from the fixed GitHub repository. It compares three numeric version components, checks the published size and SHA-256 digest, and validates the extracted inventory in a sibling directory. These checks depend on the integrity of the publishing account. The binary is unsigned. No third-party update URL can be entered in the UI.

Windows配布版は固定したGitHubリポジトリの正式版を確認し、版番号の3項目を数値で比較します。配布サイズとSHA-256、展開内容を照合します。署名のない配布形式のため、配布元の管理が前提です。認証中やClaude更新中は適用を見送ります。

After staging, a hidden Windows PowerShell helper waits for normal shutdown, switches directories and waits for the replacement window to load. It attempts to restore the previous directory on failure. Local settings remain outside the package. / 非表示の補助処理が通常終了を待ち、版を入れ替えて画面の読み込みを確認します。失敗時は旧版への復元を試みます。設定は配布先フォルダーの外に保持します。

## Validation and boundaries / 検証方法と範囲

Use `npm run smoke` to exercise normalization, delayed processes, missing data and authorization transitions. To check the UI, compare the timestamps before and after Refresh and check one delayed and one healthy card independently. / `npm run smoke` で数値変換、遅延、欠損、認証状態の変化を検査します。画面では更新前後の時刻を比較し、遅いカードと正常なカードを個別に確認します。

AI Usage uses the official CLI sign-in for plan usage. A developer API test measures different access and is unnecessary here. / AI Usageは公式CLIのログインを利用します。残量の確認に開発者向けAPIの登録・接続テストは不要です。

[User manual / 操作マニュアル](AI_Usage_Manual_JA_EN.pdf) · [Project / プロジェクト](https://github.com/FURUYAN1234/codex-usage-overlay)

## Startup updates / 起動時の自動更新

The Windows x64 package checks stable releases on startup. Version 1.6.2 defaults to Auto-install only if no preference has been saved. An explicit false value, including a rollback safeguard, takes precedence. The updater checks the asset digest and extracted files and waits for the new process to confirm startup. / Windows x64配布版は起動時に正式版を確認します。1.6.2では自動適用の設定が未保存のときにONを使います。手動でOFFにした設定と復元処理が保存したOFFは優先します。配布ファイルのハッシュと展開した内容を照合し、新しいプロセスが起動を通知するまで旧版を保持します。

## 表示と音声 / Display and speech

The shared mode and action controls are in `dist/renderer/deluxe/locale.js` and `controls.css`. The three modes use the same local language preference. Time zone selection uses IANA names. Google reads only the primary calendar for three local calendar months. Floating all-day dates stay unchanged. The Cabinet Office holiday data is packaged in `holidays.js` with its source URL. Check its coverage when preparing a release.

Kome synthesis runs in a local Web Worker with no network access. The app supplies bundled model bytes by fixed names. Maintain `dist/renderer/deluxe/kome/source.json`, Apache LICENSE, NOTICE and LICENSE-ipadic.txt and verify the files in the packaged application and docs/kome-tts. The model sizes represent only the acoustic model. Review upstream security and attribution before release.

共通操作は全モードで設定を共有します。Googleの読み取りは選んだ地域の3か月、終日は日付のまま扱います。祝日一覧は内閣府の公表期間を配布準備時に再確認します。kome-ttsの音声合成はローカルで実行します。配布前に同梱ファイルと出典・ライセンスの照合および安全性の再確認が必要です。

## Windows x64 単体版 / Single-file app

Windows上で npm run pack:single を実行すると、テスト後にWindows x64単体EXEを生成します。電子署名と公開は別工程です。カレンダーの認可はCodex側、Antigravity利用量は agy usage --json を利用し、2つの権限は共有しません。単体版は起動時に一時展開し、設定を %APPDATA%/AI Usage に保持します。

On Windows, npm run pack:single tests the app and builds a single portable x64 EXE. Signing and publication are separate. The Calendar connector in Codex and Antigravity CLI authentication are independent. The portable runtime extracts temporarily and stores settings under %APPDATA%/AI Usage.

## 1.7.7 · 診断とローカル連携 / Diagnostics and local access

デラックスの「設定」からコンソール表示を開けます。表示項目は左上の表示メニューと共通です。診断ログとMCPは個別に有効化し、デラックス終了時に停止します。診断値は保存前と読込後に許可項目に限定します。15秒の定時記録と変化の記録はUTC日付で分けて7日分を保持します。時間の空白や取得失敗をゼロに置換しません。タイムラインはPCの現地時刻を使います。

The two panel controls share the same selection. Recording and MCP are independent opt-ins. A fixed projection filters metrics on both write and read. The timeline covers a ten-minute window on the PC clock. A loopback-only HTTP endpoint checks the host, origin and bearer token and exposes two read-only tools. The application stores the local key using Electron safeStorage. Never publish client configuration, logs or personal screenshots.

公開準備では、静的ガイドを \`node scripts/render-guide.mjs\` で生成し、PDF全ページと画面を照合します。単体版は \`npm run pack:single\` で作成します。公開時はFURUの利用条件、同梱ライブラリと音声のライセンス、祝日データの出典を確認します。Stratumのコード、画像、依存パッケージは使用していません。

Regenerate the HTML guide with \`node scripts/render-guide.mjs\`, review all PDF pages, and build the standalone package with \`npm run pack:single\`. Check the FURU terms, bundled notices, voice assets and holiday attribution before release. No Stratum code, images or dependencies are included.

## AI合議の計算と送信範囲 / AI Council voting and data flow

1. 選択した2つ以上のAIに質問を送ります。独立回答が2件に満たなければ停止します。クラウドへの依頼は並行し、ローカルの生成は順番に実行します。 / At least two selected participants receive the question. The council needs two independent replies. Cloud calls run concurrently and local calls run in series.
2. 回答順を無作為に並べ替えて番号を付け、AI名を伏せた各案を回答者に渡します。元の質問や回答中の個人情報まで自動で消える保証はありません。自案への投票も可能です。 / Respondents review a shuffled, numbered list without author labels. Self-votes are possible. The question and replies may still contain personal information.
3. 独立回答を N 件とすると、先頭の有効な案番号を数え、有効票が2票以上あり、かつ得票が N/2 を超えた案を軸にします。5案で2票、1票、残り棄権なら過半数に届きません。得票率は正解率を表しません。 / A proposal needs more than N/2 votes and at least two valid votes overall, where N is the number of independent replies. With five replies, a 2–1 vote and two abstentions has no majority. Vote share does not measure accuracy.
4. 相互評価が2件以上届くと、参加順で最初に評価を返せたAIが議長になり、質問・匿名案・評価から総合回答を作ります。過半数がなければ利点と相違点を整理します。全員が回答した場合の依頼は N + N + 1 回です。 / At least two reviews are required. The first successful reviewer in roster order synthesizes the question, anonymized proposals and reviews, comparing alternatives when there is no majority. A complete round uses 2N + 1 calls.

![AI合議の集計と総合回答 / Council tally and synthesis](ai-council.png)

## 同じ設定を使う新版への切り替え / Same-profile upgrades

1.8.4以降の対応版は、同じ設定フォルダーを使う新版からの通知を受けると終了処理を行います。新版は旧プロセスの終了を待って単一起動ロックを取得します。合議画面や認証、更新が進行中なら、終了後に新版を開き直してください。既存のZIP更新では引き続き更新プログラムが終了待ちと差し戻しを扱います。

Compatible versions from 1.8.4 onward can hand the same profile to a newer executable. The new process waits for the old process to exit and acquires the single-instance lock. Close the council and complete sign-in or updates before retrying. The ZIP updater keeps its existing exit and rollback path.

## 1.8.6 · 共通の「接続・アカウント設定」ウィンドウ / Shared Connections & accounts window

小型・標準の歯車ボタンとデラックスの「設定」→「接続・アカウント設定」は、共通の別ウィンドウ「接続・アカウント設定」を開きます。開閉時に現在の表示モード（小型・標準・デラックス）、ウィンドウ位置・サイズ、最前面（Always on top）状態、デラックスの診断・MCP稼働状態を維持します。「確定」「キャンセル」「×」で閉じ、既存の設定項目、公式CLI・ブラウザー認証方式、再ログイン後の自動更新経路は従来通りです。

The gear button in Mini and Standard and Settings → Connections & accounts in Deluxe open the same standalone **Connections & accounts** window. Opening or closing it preserves the active display mode, window position and size, Always on top state, and Deluxe diagnostics/MCP activity. Close with Apply, Cancel or ×. Existing settings, official CLI/browser authentication methods and automatic refresh after sign-in remain unchanged.
