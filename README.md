# AI Usage / 残量（旧：Codex Usage）v1.8.9

Windowsで5つのAIツールの残量とリセット日時を確認できます。作業中は横長の小型バー、次の作業を決めるときは標準のカード、サブモニターにはデラックスを使えます。

Check limits and reset times for five AI tools on Windows. Keep Mini beside your work, compare accounts in Standard or monitor running jobs and PC load in Deluxe.

## ダウンロード / Download

**迷ったら単体EXE版を選んでください。** どちらも同じ機能です。片方だけで使えます。
**Choose the standalone EXE if unsure.** Both editions have the same features. You only need one.

<p>
  <a href="https://github.com/FURUYAN1234/codex-usage-overlay/releases/download/v1.8.9/AI-Usage-1.8.9-windows-x64.exe"><img src="docs/assets/button-app.png" alt="単体EXE版を直接ダウンロード（おすすめ） / Download EXE" width="252"></a>
  <a href="https://github.com/FURUYAN1234/codex-usage-overlay/releases/download/v1.8.9/CodexUsage-v1.8.9-windows-x64.zip"><img src="docs/assets/button-folder.png" alt="フォルダー版ZIPを直接ダウンロード / Download folder ZIP" width="252"></a>
</p>

- **単体EXE版**　ファイル1つで使いたい方へ。`AI-Usage-1.8.9-windows-x64.exe` を保存し、ダブルクリックします。初回は展開に少し時間がかかります。<br>**Standalone** — Save and double-click the EXE. Allow a moment for extraction.
- **フォルダー版ZIP**　ファイル一式を自分で管理したい方へ。`CodexUsage-v1.8.9-windows-x64.zip` を右クリックして「すべて展開」を選び、展開先の `Codex Usage.exe` をダブルクリックします。中身は一緒に保管してください。<br>**Folder build** — Choose Extract All, then double-click `Codex Usage.exe`. Keep the extracted files together.

<p>
  <a href="https://note.com/happy_duck780/n/n75393114c6c7"><img src="docs/assets/button-note.png" alt="noteで使い方を読む / Illustrated guide" width="202"></a>
  <a href="https://raw.githubusercontent.com/FURUYAN1234/codex-usage-overlay/main/docs/AI_Usage_Manual_JA_EN.pdf"><img src="docs/assets/button-manual.png" alt="説明書PDF / Japanese and English manual" width="202"></a>
  <a href="https://www.youtube.com/watch?v=b4WOrNfLcUM"><img src="docs/assets/button-youtube.png" alt="全機能をYouTubeで見る / Watch the full guide on YouTube" width="202"></a>
</p>

**起動のたびに警告が出る場合**　単体EXEは実行のたびに一時展開します。警告が繰り返される場合は、展開先を固定できるフォルダー版も選択肢です。両方とも未署名なので、警告がなくなる保証はありません。配布元と下のハッシュ値を確認し、不明な警告が出たら実行を中止してください。Windowsの保護機能を切る必要はありません。

**Repeated warnings?** The folder build avoids extracting the app at every launch. Either unsigned build can still trigger a warning. Check the source and hash. Stop if unsure and leave Windows protection enabled.

**Windows x64 · v1.8.9**　どちらも未署名です。開く前に配布元と [SHA256SUMS.txt](https://github.com/FURUYAN1234/codex-usage-overlay/releases/download/v1.8.9/SHA256SUMS.txt) を確認してください。説明書は日本語・英語併記の全8ページです。

Both builds are unsigned. Check the source and SHA-256 before running it. The eight-page PDF covers both languages.

[GitHubトップ / Repository](https://github.com/FURUYAN1234/codex-usage-overlay) · [開発者向けソースZIP（実行ファイルなし） / Source only](https://github.com/FURUYAN1234/codex-usage-overlay/archive/refs/heads/main.zip) · [操作ガイド / Instructions](docs/deluxe.md) · [技術解説 / Technical guide](docs/technical-guide.md) · [更新履歴 / Changelog](#changelog--更新履歴)

## 利用枠の並べ替え / Reorder providers

デラックスの「利用枠の残り」でAIの行を上下にドラッグし、線が出た位置で離します。Escで中止できます。タッチ画面では左のアイコンから移動し、行のほかの部分でスクロールします。クリックすると詳細と上下ボタンを開けます。表示順は3モード共通で、次回の起動時にも残ります。

In Deluxe, drag a row in Remaining quota and release it at the insertion line. Press Esc to cancel. On touchscreens, drag the icon or swipe elsewhere on the row to scroll. Click a row for details and the Up and Down buttons. All three modes share the saved order across restarts.

## 画面の選び方 / Choose a view

左上の「小型」「標準」「デラックス」で切り替えます。デラックスの画面はv1.8.5、標準と小型はv1.7.7の例です。残量、予定、診断値は説明用のサンプルです。

Use the three buttons at the top left. The Deluxe screenshot shows v1.8.5. Standard and Mini show v1.7.7. Readings and events are sample data.

![デラックスは処理の監視、標準は利用枠の比較、小型は作業中の残量確認 / Compare Deluxe, Standard and Mini](docs/assets/mode-guide.png)

### デラックス / Deluxe

![デラックス。上段に残量・稼働状況・PC負荷、下段にカレンダーと予定 / Deluxe dashboard](docs/assets/deluxe-screen.png)

| 見る場所 / Panel | この画面で分かること / Reading the example |
| --- | --- |
| 左上・利用枠の残り / Quotas | Codexの5時間枠は残り84％、週間枠は62％。右端は各枠が戻るまでの時間です。<br>Codex has 84% of its five-hour limit and 62% of its weekly limit left. Each has a separate reset. |
| 中央・AI稼働状況 / Active jobs | T3 CodeでCodexとAntigravityが各1件実行中。ComfyUIのキューは別表示です。<br>Two T3 jobs are running. The ComfyUI queue is shown separately. |
| 右上・システム / System | GPU使用率82.99％はPC全体の値です。クラウド側の進捗率は示しません。<br>82.99% is GPU utilization across the PC. Cloud jobs may continue even when this is low. |
| 中段・履歴 / History | モデル別の内訳、7日間のトークン使用量、過去24時間のT3実行履歴を確認できます。<br>Compare the model breakdown, seven days of tokens and 24 hours of T3 activity. |
| 下段・カレンダー / Calendar | 3か月の日付と、選択日・翌日の予定が並びます。<br>See three months and a two-day agenda. |

### 標準（中） / Standard

<p><a href="docs/assets/app-screen.png"><img src="docs/assets/app-screen.png" width="390" alt="標準。5サービスの残量とリセット日時 / All five provider cards with reset times"></a></p>

Codexは5時間枠が残り72％、週間枠が38％です。各バーの下でリセット日時を確認できます。クレジット残高は小数第2位まで表示し、マウスを重ねると全桁を確認できます。Antigravityはモデルグループごとに表示します。

Codex has 72% left in the five-hour window and 38% in the weekly window. Reset times appear below the bars. Hover over the two-decimal credit balance for the full value. Antigravity separates model groups.

### 小型 / Mini

![小型。標準の残量を横一列に集約 / Mini bar with the same readings as Standard](docs/assets/mini-screen.png)

左端の72％と38％は標準と同じ値です。リングはそのサービスで最も残りが少ない枠を示します。マウスを重ねると詳細が表示され、サービスをクリックすると標準に戻ります。

The 72% and 38% match the card above. Each ring shows the lowest remaining percentage for that service. Hover for details or click a service to return to Standard.

## AI合議 / AI Council

小型・標準・デラックスのどの画面でも「AI合議」を押すと、表示モードを変えずに別ウィンドウが開きます。もう一度押すと、入力中の質問を残したまま同じ窓が前面に戻ります。複数のAIに同じ質問を送り、各案の理由や異論を見比べられます。下の例では、初めて図書館を訪れた人に本の探し方をどう案内するかを相談しました。Claude Codeの案1に5票が集まり、議長のCodexが提案をまとめています。

Select **AI Council** in Mini, Standard or Deluxe. A separate window opens without switching modes. Select it again to bring your draft back to the front. You can compare answers to a single question, including the reasons and objections behind each proposal. In the example below, five AIs considered how to help first-time library visitors find books. Proposal 1 from Claude Code received five votes. Codex chaired the discussion and wrote the synthesis.

![AI合議の参加AI・議事録・採決結果 / AI Council participants, transcript and votes](docs/ai-council.png)

1. **参加AIを2つ以上選びます。** 初期選択はクラウドのみ。「全員」「クラウドのみ」「ローカルのみ」「解除」と個別のチェックを使えます。候補が足りないときは、各社のツールにログインするか、対応するローカルモデルを起動して「再検出」。CLI検出だけではログインや回答の成功までは分かりません。<br>
   **Choose at least two AIs.** Only cloud tools start selected. Use Select all, Cloud only, Local only, None or individual checkboxes. If needed, sign in to a supported tool or start a local model and press Refresh. CLI detection alone does not verify sign-in or a successful response.
2. **質問は最大10,000文字。** Windowsの日本語音声認識も使えます。文字と宛先を確認して「合議を開始」を押します。<br>
   **Enter up to 10,000 characters.** Windows dictation supports Japanese. Check the text and recipients before pressing Start council.
3. **独立回答 → 相互評価 → 総合回答。** 各AIが発言者名を伏せた案を比較・投票し、参加AIの一つが議長としてまとめます。独立回答または評価が2件に届かなければ次の段階には進みません。過半数なしの場合は各案の違いに注目してください。採決に関する不適切な記述を検出すると要約を保留し、各案を再掲します。<br>
   **Opinions → Peer review → Synthesis.** AIs compare unattributed proposals and vote. One participant acts as chair. The first two stages each require at least two responses. When there is no majority, compare the differences. If the app flags a voting claim in the synthesis, it shows the proposals again instead.
4. **「読み上げ」をON** にするとAI別に声を割り当て、再生位置を追います。速度は1、1.5、2、2.5倍。手動スクロール後は「読上位置へ」、結果から入力に戻るには「クリア」を押します。<br>
   **Read aloud** assigns voices by AI and follows playback at 1×, 1.5×, 2× or 2.5×. Use Follow voice after scrolling and Clear to return to input.

**送信と費用 / Sharing and cost**<br>
質問は選んだAIに送信されます。相互評価では発言者名を伏せた案、議長には案と評価も渡ります。クラウドとローカルを混ぜると、ローカルの案もクラウドに渡り得ます。本文の個人情報や秘密はあらかじめ取り除いてください。合議は複数回のリクエストを行い、利用枠を消費します。契約によっては料金が発生し、提供元に履歴が残る場合があります。「中止」で送信済みの内容を取り消すことはできません。

Selected AIs receive the question. Reviewers see unattributed proposals and the chair receives proposals and reviews. A mixed panel may send local answers to cloud providers. Remove personal or confidential information first. Multiple requests use quota, may incur charges under your plan and may leave provider records. Stop cannot recall requests already sent.

| 目的 / Goal | 操作 / Action |
| --- | --- |
| 一部をコピー / Copy a section | 「コピー・保存・印刷」で総合回答のみ、独立回答、相互評価・採決、議事録の全文から選びます。<br>Open Copy, save or print and choose the summary, individual answers, reviews and votes, or full transcript. |
| 全文を持ち出す / Export | TXT・JSON保存と印刷は質問、AI名、回答、採決を含みます。共有前に内容を確認してください。<br>TXT, JSON and print include your question, AI names, responses and votes. Review before sharing. |
| 後で読み返す / Revisit | 「履歴」→「今回の合議を保存」。自動保存は初期OFF。記録を開いて「この質問を再利用」すると入力欄に戻ります。「全履歴をJSON保存」で一括出力できます。<br>In History, save this session. Auto-save is off by default. Open a record to reuse its question in the editor or export all saved sessions as JSON. |
| 保存分を消す / Delete | 「履歴」で対象の「削除」を押し、確認します。「クリア」では保存分は消えません。書き出したファイルや提供元の記録は別に管理してください。<br>Confirm Delete beside the saved record in History. Clear leaves saved records intact. Manage exported files and provider records separately. |

## 初めて使う方へ / Quick start

どちらも初回はデラックスで開き、次回からは前回の表示モードで起動します。各AIの利用枠はログイン済みの対応ツールから取得します。AI Usageに各サービスのAPIキーを入力する必要はありません。

Both editions start in Deluxe on first use and remember the last display mode. It uses your existing sign-ins for quota checks. You do not need to enter API keys in AI Usage.

1. 上の「ダウンロード」で片方を選び、手順に沿って起動します。どちらも管理者権限やNode.jsの導入は不要です。<br>Choose one package above. Neither requires administrator privileges or a separate Node.js installation.
2. **GoogleアカウントはAI Usageに入力しません。** Antigravityの利用枠はログイン済みのAntigravity CLIから取得します。予定はCodexに接続したGoogleカレンダーから読み取ります。Antigravityと同じGoogleアカウントを選べますが、カレンダーの利用許可は別です。接続済みなら再入力せず「更新」。未接続ならCodex側でGoogleカレンダーを接続してから「更新」を押します。
   **Do not enter Google credentials in AI Usage.** Antigravity uses its signed-in CLI. For events, connect Google Calendar in Codex. The same Google account can be selected, with separate Calendar authorization. When already connected, just press Refresh.
3. カレンダーの右側に今日・明日の予定を表示します。日付を選ぶとその日と翌日に切り替わり、「今日」で戻ります。時計・祝日・アラーム・タイマーはGoogle連携なしで利用できます。利用枠の取得には対象のCLIとログインが必要です。T3の履歴にはローカルのT3データ、GPUの一部の値にはNVIDIAの計測環境が必要です。
   The agenda shows today and tomorrow, or a selected date and the next day. Choose Today to return. Clock, holidays, alarms and timers work without Calendar. Quotas require the corresponding signed-in tools. Run history uses local T3 data. Some GPU readings require NVIDIA telemetry.

### 画面とボタン / Controls

| 操作 / Control | 使い方 / What it does |
| --- | --- |
| ピン / Pin | 小型・標準を最前面に固定します。もう一度押すと解除します。<br>Keep Mini or Standard on top. Press again to unpin. |
| ベル / Bell | アラームとタイマーを設定し、通知音と声を試聴します。<br>Schedule alarms or timers and preview the audio. |
| 更新 / Refresh | 今すぐ利用枠を再取得します。アプリのバージョンは変わりません。<br>Refresh the readings without updating the app. |
| 本のアイコン / Manual | 日英の説明書PDFを開きます。トレイからも開けます。<br>Open the bilingual PDF from the header or tray. |
| 設定 / Settings | 小型・標準の歯車から共通の別ウィンドウ「接続・アカウント設定」を開き、デラックスは「設定」内の「接続・アカウント設定」から同じ画面を開きます。表示モード・位置・サイズ・最前面・デラックスの診断を保ったまま、日本語・英語、配色、スリープ抑止、再ログイン、Claude連携、更新、ショートカット、終了など既存の項目を操作できます。「確定」「キャンセル」「×」で閉じ、再ログイン後は従来通り自動更新されます。<br>The gear in Mini and Standard opens a shared **Connections & accounts** window, and Deluxe opens the same window from Settings → **Connections & accounts**. View mode, position, size, Always on top and Deluxe diagnostics stay intact. Existing options (language, appearance, keep awake, sign-in, Claude integration, updates, shortcuts, quit), sign-in flows and automatic refresh after sign-in are unchanged. Close with Apply, Cancel or ×. |
| 標準の ▾ / ▸ と ↑ / ↓ / Card controls | サービスを折りたたみ、または並べ替えます。並び順は小型にも反映されます。<br>Collapse or reorder cards. Mini follows the same order. |
| 標準のウィンドウ操作 / Standard window | 「─」は最小化、「□」は最大化・復元、「×」はトレイに収納。どちらもCtrl+Shift+Uで表示を切り替えます。<br>Minimize, maximize or restore, or use × to hide to the tray. Ctrl+Shift+U toggles visibility in either edition. |

標準はカードの量に合わせて高さを調整します。終了するには「接続・アカウント設定」の「アプリを終了」またはトレイの終了操作を使います。

Standard adjusts its height to the cards. To exit, use **Quit AI Usage** in **Connections & accounts** or the tray menu.

### デラックスの配置と配色 / Deluxe layout and theme

「設定」→ 配色は自動（Windowsに追従）・ライト・ダークから選択。「確定」で保存、×・Escで破棄します。見出しのドラッグで配置を交換し、矢印で非表示にできます。上部の「表示」でチェックして「確定」すると元に戻ります。中央にはStrataの接続状態も表示します（ローカルの8080・8082でモデル一覧を確認、生成件数には含めません）。システムの「全項目」で右側を2段に拡張し、4つのグラフとGPU・システム・ドライブ・通信の表を同時表示します。

In Settings choose Auto (Windows), Light or Dark. Apply saves edits. × or Esc discards edits. Drag headings to swap panels and hide with the chevrons. Restore via Panels → check → Apply. Strata shows model service availability on localhost ports 8080 and 8082. It is not counted as an active job. System → All sensors expands the right column to show four charts and four hardware tables together.

## 予約と通知 / Alarms and playback

時計横の次の通知は時刻と残り時間を表示します。ベルで最大24件の予約を管理できます。日付指定、日本の祝日除外、再生回数と順序、1〜30分の6段階のスヌーズに対応。「声を聴く」で入力した言葉だけを確認できます。スリープ抑止は既定でオフ。設定から予約中のみ、または起動中は表示も維持する設定を選べます。手動スリープや終了中は鳴りません。

The next alert appears beside the clock. Use the bell to manage up to 24 alarms and timers. Set a date, skip Japanese holidays, choose playback order, repetition and snooze time. Hear voice previews a message. Keep awake is off by default. You can prevent idle sleep while alerts are pending or keep the display on while the app runs. Manual sleep or exiting stops alerts.

### アラームの声を選ぶ / Choosing an alarm voice

ベル →「日本語音声」で内蔵のkome、またはPCにインストール済みのWindows日本語音声を選びます。komeの3サイズは同じ話者です。「声を聴く」は声だけ、下の▶は「通知音を聴く」「通知音 → 声を聴く」「声 → 通知音を聴く」のように再生内容を表示し、1回だけ再生します。試聴で予約は追加されません。アラームやタイマーごとに声を保存します。Windowsの音声データは同梱せず、追加のサービス登録は不要です。選んだ音声が使えないときは表示で通知します。

Open the bell and choose Japanese voice. Use the bundled kome voice (three sizes) or one of the Japanese voices installed in Windows. Hear voice previews speech alone. The lower ▶ button displays the playback order and plays the selection once without saving. Each alarm or timer remembers its own voice. Windows voices are not bundled. If the chosen voice is unavailable, the app displays an error.

## 診断タイムライン / Investigating a slowdown

デラックスの「設定」→「診断・MCP」で「診断ログを記録」をオンにして「確定」。もう一度同じ画面を開き「時系列で見る」を押すと、直近10分の記録を確認できます。日時を選ぶとPCの現地時刻で前後5分を表示します。「変化のみ」「要確認」で絞り込めます。記録は初期状態でオフです。開始前の状況は復元できません。MCP接続は不要です。

In Deluxe, open Settings → Diagnostics & MCP, enable diagnostic logging and apply. Reopen the panel and open the timeline. Inspect the last ten minutes or select a PC-local time for five minutes on either side. Filter by changes or warnings. Recording starts only after opt-in. MCP access is optional.

![診断タイムラインで負荷と実行件数を比較 / CPU, GPU, free memory and job count at each sample](docs/assets/timeline-screen.png)

**読み方の例**　上の表の「空きVRAM」だけをグラフにしました。22時38分32秒に493 MiBまで減り、30秒後に過去24時間の失敗件数が1件に変化しています。前後関係だけでは原因は特定できません。

**Example.** The chart plots the free VRAM column above at 15-second intervals. Free VRAM fell to 493 MiB at 22:38:32. The 24-hour failure count changed to one 30 seconds later. Timing alone cannot establish the cause.

![オレンジは空きVRAMが512 MiBを下回った3回の記録 / Three samples below 512 MiB are highlighted](docs/assets/vram-guide.png)

「診断・MCP」→「時系列で見る」でPC負荷とAIの実行件数を並べて確認できます。「変化のみ」「要確認」で絞り込めます。空きRAM・VRAMが512 MiBを下回った時刻、応答の途切れ、24時間の失敗件数の増加などは調査の目安です。レポートとMCPにも同じ変化を含めます。10分間に64件を超える場合は直近64件を表示し、全件は保存先で確認できます。

Open Diagnostics & MCP → Timeline to compare PC load and AI job counts. Changes and Review focus on events such as free RAM or VRAM below 512 MiB, lost responses or increased failure counts. Reports and MCP include the same markers. Windows with more than 64 entries show the latest 64. Open the log folder for the full record.

[Stratum](https://github.com/foxn2000/stratum) を参考にしたのは、変化を時系列でたどる考え方です。AI Usage 自身がPCで取得した数値を使う独自実装です。Stratumのコードや素材は含みません。中央の「Strata」は別のローカルサービスです。

Stratum inspired the idea of reviewing changes over time. AI Usage uses its own implementation and local measurements. No Stratum code or assets are included. The Strata indicator refers to a separate local service.

### ログの保存・レポート・MCP / Logs, reports and MCP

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

## 利用枠の取得と更新 / Quota sources and refresh

| サービス / Service | 取得元 / Source | 自動更新 / Refresh | 読み方・条件 / Notes |
| --- | --- | --- | --- |
| Codex | `codex app-server` → `account/rateLimits/read` | 5分 / 5 min | DesktopまたはCLIにログイン。利用枠、リセット時刻、クレジット残高。<br>Sign in on Desktop or CLI for limits, resets and credits. |
| Antigravity | `agy usage --json` | 15分・アカウント変更時 / 15 min and account changes | ログイン状態の変化を検出し、モデルグループ別に表示。<br>Detects changes in `agy login --status` via a hash and groups limits by model. |
| Muse Code | `muse usage --json` | 10分 / 10 min | WindowsまたはWSL UbuntuのCLI。デスクトップ版と別契約で、未契約時は自動で折りたたみます。<br>Requires the Muse Code plan, separate from the consumer desktop app. Unsubscribed cards collapse. |
| Claude Code | 公式 / Official `statusLine` → `rate_limits` | ターミナル利用時 / During CLI use | CLI v2.1.80以上と対応する有料プラン。通常のデスクトップチャットだけでは連動しません。<br>Requires a supported paid plan and terminal CLI v2.1.80+. Regular desktop chats do not trigger updates. |
| Grok Build | `grok usage --json` | 5分・ログイン後 / 5 min and after sign-in | 公式CLIで契約枠と次のリセットを確認。<br>The official CLI reports plan allowance and the next reset. |

標準でカードを開き、ログイン案内が出たら該当するツールで認証して「更新」を押します。取得できる枠は契約やサービスによって異なります。

Open a card in Standard, sign in through the relevant tool if prompted and press Refresh. Available windows depend on the plan and service.

### Sign in to Grok Build / Grok Buildのはじめ方

1. Install the [official Grok CLI](https://docs.grok.com/build/overview) for Windows. The desktop app alone may not install the CLI. / Windows版の公式CLIを導入します。デスクトップアプリだけではCLIが入っていない場合があります。標準の確認先は `%USERPROFILE%\.grok\bin\grok.exe` です。
2. Expand **Grok Build** and select **Sign in to Grok Build**. Approve the account in your browser. / **Grok Build** を開いて **「Grok Buildにログイン」** を押し、ブラウザーで認証します。ログインコマンドの入力は不要です。
3. Check the plan, remaining percentage and reset time. Open **Connections & accounts** (from the gear in Mini/Standard, or from Settings in Deluxe) to switch accounts; automatic refresh runs as before after sign-in. / 認証後にプラン名・残り％・リセット予定が表示されます。アカウント切替は「接続・アカウント設定」（小型・標準の歯車、またはデラックスの「設定」内）から行え、再ログイン後は従来通り自動更新されます。

One Grok Build card is shown. A shared plan is counted once. A developer API key is unnecessary for this display. / Grok関連の標準表示はGrok Buildの1枚です。共通枠を二重に数えません。この表示に開発者用APIキーは不要です。

### Claude Codeの連携 / Connect Claude Code

1. 標準のClaudeカードで、古いCLIは「CLIを自動更新して再起動」で更新し、「連携を設定」を選びます。独自の `statusLine` があるときは上書きしません。<br>Update an older CLI if prompted, then select **Enable Claude statusLine**. Existing custom status lines are preserved.
2. 「ターミナルで Claude Code を起動」を押してログインします。フォルダーの信頼確認が出たら、場所と中身を確認して判断してください。<br>Choose **Open Claude Code** and sign in. Review the working folder before accepting any trust prompt.
3. 通常のやり取りの後に5時間枠、週間枠、リセット日時を確認します。新たにメッセージを送ると契約枠を使います。<br>After a normal CLI exchange, check both windows and reset times. Sending a new message consumes allowance.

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

Available windows vary by account. The app shows the windows Codex and Antigravity return and displays **Unavailable / 取得不可** when a value or balance is missing. Codex and Antigravity errors are handled independently, and after a failed refresh each section keeps and labels any previously fetched values. / 取得できる利用枠はアカウントによって異なります。CodexおよびAntigravityから返った枠だけを表示し、値や残高が返らないときは「取得不可」と表示します。Codex側とAntigravity側のエラーは独立して扱い、更新に失敗したときも前回の値があれば各セクションにその旨を表示します。

**サービス起動待ち** means the Grok CLI is starting its background service. Keep the card open or use the other cards while it starts. A temporary failure triggers one retry after 20 seconds per refresh. / **サービス起動待ち** は、Grok CLIが準備中の状態です。ほかのカードはそのまま使えます。一時的な取得失敗には、手動・自動更新のたびに20秒後に1回再試行します。

A timeout can leave the last successful reading on screen. Check the timestamp and try **Refresh**. A timeout alone does not require a new sign-in. / 応答が遅いと、前回の値と取得時刻を表示する場合があります。「更新」で再試行してください。タイムアウトだけで再ログインする必要はありません。

Codex can make three attempts within one read. A temporary connection failure can trigger a separate retry after 20 seconds. Claude Code reflects the latest local session. / Codexは1回の取得中に最大3回試します。一時的な通信エラーでは20秒後に再試行する場合があります。Claude Codeの表示は直近のローカルセッションに基づきます。

## 更新と自動起動 / Updates and startup

**v1.8.9から単体EXE版とフォルダー版の更新手順は共通です。** 起動時と、その後6時間ごとに新版を確認します。「更新して再起動」で使用中の形式のファイルを取得し、SHA-256を照合してから差し替えて再起動します。「後で」を選んだ場合も「設定」→「アプリの更新を確認」からいつでも再開できます。合議画面を開いている間や認証中は更新を保留します。

**Both formats use the same updater from v1.8.9.** It checks at startup and every six hours. Choose **Update** to download, verify and restart, or **Later** to postpone. You can check again in Settings. Updates wait while Council is open or sign-in is in progress.

- 初期設定は通知です。確認を省きたい場合のみ「アプリ更新を自動適用」をオンにします。旧版で自動適用がオンだった場合も、v1.8.9で改めて選べます。<br>Notifications are the default. Enable automatic installation if preferred, including after upgrading from older versions.
- **v1.8.8以前の単体EXEから移行する方**は、今回だけ上の単体EXEを保存して開いてください。旧版の終了を求められたらトレイの「終了」→「再試行」。次回からはアプリ内で更新できます。<br>Users of older standalone versions need to open the new EXE once. Quit the old copy from the tray and retry if prompted.
- 旧フォルダー版で更新を見送る表示が続く場合は、旧版を終了し、上のフォルダー版ZIPを新しい空のフォルダーに「すべて展開」して、`Codex Usage.exe` を開きます。スタートアップを使う場合は「この版に切替」を選びます。PCの保護設定は変更しないでください。<br>If an older folder build cannot update, quit it, extract the new folder ZIP into an empty directory, run `Codex Usage.exe` and switch your startup shortcut. Leave Windows protections enabled.
- 両形式で既存の設定を引き継ぎます。旧版で両方の設定がすでにある場合は、上書きを避けるためそれぞれの設定を使います。<br>Existing preferences carry over. When two legacy profiles already exist, each keeps its own settings.

- v1.5.5以前からは、旧版を終了し、新しいフォルダー版を空の専用フォルダーに展開してショートカットを更新します。ソースZIPにはビルド済みの実行ファイルは入っていません。<br>For v1.5.5 or earlier, quit, extract the new packaged folder build into an empty directory and update your shortcuts. The source ZIP contains no ready-to-run executable.
- 保存先への書き込みが必要です。アプリのフォルダーにファイルを追加・変更すると更新を見送ります。新版の起動に失敗した場合は旧版への復元を試みます。<br>Keep the application directory and its parent writable. Extra or modified files can prevent an update. If the new window fails to launch, the updater attempts a rollback.

### Windowsサインイン時の起動 / Start at sign-in

ファイルの置き場所を決めてから、使いたい方の版を開いて操作します。別の版が起動中なら、先に通知領域から「終了」してください。Windows配布版では「設定」→「ショートカット」から、デスクトップとスタートアップを個別に「作成」「この版に切替」「削除」できます。変更はすぐに反映されます。管理対象の直前版へのリンクは新版の起動時に更新を試みます。旧名のリンクは「この版に切替」を選びます。同名の保護されたリンクや重複があれば、Windowsでリンク先を確認してください。

In the Windows build, open Settings → Shortcuts to create, switch or remove Desktop and Startup links independently. Changes apply immediately. A newer version tries to refresh managed links pointing to the previous build. Use Switch here for a recognized legacy link. Inspect protected or duplicate shortcuts in Windows.

自動起動だけをやめるには「スタートアップ」の「削除」を押します。本体や履歴は残ります。単体版の利用をやめる場合は、必要な履歴を出力し、不要な履歴と両方のリンクを削除してから、トレイで終了し、単体EXEを削除します。設定や別に保存したファイルは自動削除されません。

Remove Startup to stop launch at sign-in. The app and history remain. To retire the standalone edition, export records you need, delete unwanted records and both shortcuts, quit from the tray, then remove the EXE. Settings and exported files remain.

**手動で作ったリンク / Manually created shortcuts**

普段使うEXEのショートカットを作成し、Win＋Rで `shell:startup` を開いて置きます。解除するにはショートカットを削除します。ファイル名を変えたらリンク先も更新します。

Create a shortcut to the EXE you use, open `shell:startup` with Win+R and place the shortcut there. Remove it to disable startup. Update its target if the EXE name changes.

## Data handling / データの扱い

Both editions request public release metadata and selected update files from GitHub without sending account details or usage readings. / 両形式とも更新確認のためGitHubに接続します。AIのアカウント情報・残量・ログイン情報は更新要求に含めません。

If the display process stops, the app attempts to reload it. A small local lifecycle log records event times, version, process ID and exit categories. / 表示処理が異常終了すると、画面の再読み込みを試みます。起動や終了の時刻・版・プロセス番号・終了区分は端末内の小さなログに記録します。画面が見えない場合はトレイから再表示し、アイコンもなければアプリを起動し直してください。

通常の残量照会は読み取り専用です。「残量を復旧」で確認後に1回送信する場合は契約枠を使用します。Claudeの残量は公式の `statusLine` からローカルキャッシュに受け取ります。Claudeの認証ファイルは読み取らず、AnthropicのAPIを直接呼び出しません。各サービスの認証情報や生のエラー文は残量表示に渡しません。

Routine quota reads are read-only. A confirmed one-turn recovery uses your allowance. Claude Code supplies rate limits through the official status line and a local cache. AI Usage does not read Claude credentials or call Anthropic APIs directly. Credentials and raw backend errors stay out of quota cards.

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
python scripts/verify_package.py verify release-build/CodexUsage-v1.8.9-windows-x64.zip
```

The verifier compares the extracted files against the internal SHA-256 manifest. / 検証スクリプトは、ZIPを展開して同梱のSHA-256マニフェストと照合します。

## License / 利用条件

FURU-owned code is free to use under the [FURU Application Terms / FURU アプリ利用条件](LICENSE), a custom source-available license. Electron and other third-party components retain their respective licenses. / FURUのコードは、ソースを公開する独自の利用条件に基づいて無料で利用できます。Electronなど第三者の部分には、それぞれのライセンスが適用されます。

[Third-party notices / 第三者の権利表示](docs/THIRD-PARTY-NOTICES.txt) · [kome-tts NOTICE](dist/renderer/deluxe/kome/NOTICE)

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

## Changelog / 更新履歴

- **v1.8.9 (2027-01-02)** — Open the same AI Council window from Mini, Standard or Deluxe. Both builds now offer one-click updates and restore the last mode. / 小型と標準にも「AI合議」を追加しました。どの表示モードからも同じ別ウィンドウで相談できます。両形式で新版の通知とボタンによる更新、前回モードでの起動に対応しました。
- **v1.8.8 (2026-12-31)** — Restored dark backgrounds for quota cards and status labels in Standard mode. / 標準モードのダーク表示で、利用枠のカードと取得状況の背景を暗くし、残量やリセット時刻を読みやすくしました。
- **v1.8.7 (2026-12-31)** — Drag to reorder AI providers in Deluxe. Quota updates no longer interrupt a click or drag. / デラックスでAIの行をドラッグして並べ替えられます。残量更新がクリックやドラッグに重なっても操作を続けられます。
- **v1.8.6 (2026-12-31)** — Mini and Standard now open a shared **Connections & accounts** window from the gear button, and Deluxe opens the same window from Settings → **Connections & accounts**, preserving the view mode, window position, size, Always on top state and Deluxe diagnostics. Close with Apply, Cancel or ×. Existing settings, authentication methods and automatic refresh after sign-in remain unchanged. / 小型・標準の歯車から共通の別ウィンドウ「接続・アカウント設定」を開き、デラックスも「設定」内の「接続・アカウント設定」から同じ画面を開くようにしました。表示モード・位置・サイズ・最前面・デラックスの診断を維持したまま操作でき、「確定」「キャンセル」「×」で閉じられます。既存の設定項目、認証方式、再ログイン後の自動更新は従来通りです。
- **v1.8.5 (2026-12-30)** — AI Council with selectable participants, Japanese dictation, read-aloud playback and transcript export. Added shortcut management and handoff between supported builds. / AI合議で参加AIの選択、日本語音声入力、読み上げ、議事録の保存・出力に対応。ショートカット管理と対応版同士の切り替えを追加。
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
