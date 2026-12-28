# AI Usage v1.6.4 · Technical guide / 技術解説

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

[User manual / 操作マニュアル](AI_Usage_Manual_JA.pdf) · [Project / プロジェクト](https://github.com/FURUYAN1234/codex-usage-overlay)

## Startup updates / 起動時の自動更新

The Windows x64 package checks stable releases on startup. Version 1.6.2 defaults to Auto-install only if no preference has been saved. An explicit false value, including a rollback safeguard, takes precedence. The updater checks the asset digest and extracted files and waits for the new process to confirm startup. / Windows x64配布版は起動時に正式版を確認します。1.6.2では自動適用の設定が未保存のときにONを使います。手動でOFFにした設定と復元処理が保存したOFFは優先します。配布ファイルのハッシュと展開した内容を照合し、新しいプロセスが起動を通知するまで旧版を保持します。
