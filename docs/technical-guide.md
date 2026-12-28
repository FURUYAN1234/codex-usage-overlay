# AI Usage v1.5.5 · Technical guide / 技術解説

## What “remaining” measures / 残り枠の定義

Each quota is relative to its own service and time window. Comparing two percentages does not compare token counts. / 残り％は各サービスの時間枠を基準とした割合です。同じ50％でも利用可能なトークン数は異なります。

![Data sources / 取得元と更新間隔](assets/guide-architecture.png)

Grok CLI supplies the amount used. For a finite value from 0 to 100, the adapter subtracts that value from 100. Missing values stay unknown. Reset timestamps are converted to local time. / Grok CLIの使用率が0〜100の有限値なら、100から引いて残り枠に換算します。欠損値は不明のまま扱い、リセット予定は現地時間に変換します。

## Concurrent updates / 更新処理

The main process keeps a separate in-flight request for each provider. A second click reuses the active read. The renderer releases the button after 1.2 seconds and shows the elapsed wait on the relevant card after five seconds. / メインプロセスは各AIにつき取得処理を１件だけ管理します。再度押した場合は進行中の取得を共有します。更新受付から1.2秒でボタンを戻し、5秒を過ぎたカードに経過秒数を表示します。

A failed read preserves available prior readings with their original times. A Grok login invalidates any pending result from the previous account. The Grok reader waits up to 90 seconds. On a service startup warning it allows up to 165 seconds from launch for the first attempt. A transient failure schedules one retry after 20 seconds, capped at 90 seconds. / 一時的な取得失敗では前回の数値と時刻を保持します。Grokの再認証時はそれまでのアカウントの処理結果を無効にします。Grokの待機は通常90秒までです。初回にサービスの起動待ちを検出した場合は起動から最大165秒まで待ちます。一時エラーでは20秒後に1回、最大90秒で再試行します。

## Muse Code and window recovery / Muse Codeと画面の復帰

When the CLI reports server_sent_no_usage, the card shows Awaiting usage and retries once after 20 seconds. A timed-out WSL probe is distinct from a missing command. / 初回の利用枠が返らない場合は「反映待ち」と表示し、20秒後に一度だけ再試行します。WSLの応答遅延とCLI未導入を区別します。

A renderer failure triggers a reload with a 30-second guard against repeated failures. The local lifecycle log omits account data and command output. / 表示プロセスが停止すると再読み込みを試み、30秒以内の連続復旧を抑制します。ローカルの起動・終了ログにはアカウントやコマンド出力を含めません。

## Validation and boundaries / 検証方法と範囲

Use `npm run smoke` to exercise normalization, delayed processes, missing data and authorization transitions. To check the UI, compare the timestamps before and after Refresh and check one delayed and one healthy card independently. / `npm run smoke` で数値変換、遅延、欠損、認証状態の変化を検査します。画面では更新前後の時刻を比較し、遅いカードと正常なカードを個別に確認します。

AI Usage uses the official CLI sign-in for plan usage. A developer API test measures different access and is unnecessary here. / AI Usageは公式CLIのログインを利用します。残量の確認に開発者向けAPIの登録・接続テストは不要です。

[User manual / 操作マニュアル](AI_Usage_Manual_JA.pdf) · [Project / プロジェクト](https://github.com/FURUYAN1234/codex-usage-overlay)
