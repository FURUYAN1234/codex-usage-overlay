// Both the in-app guide and the printable manual use this source.
export const sections=[
 ['はじめに','Getting started',[
 ['画面の切り替え','Display modes','左の小型・標準・デラックスで切り替えます。水色が現在のモードです。小型は残量の一覧、標準はアカウントの操作、デラックスは全画面での監視に向いています。','Choose Mini, Standard or Deluxe on the left. Cyan indicates the current mode. Use Mini for a quick check, Standard for account actions and Deluxe for full-screen monitoring.'],
 ['共通の操作','Shared controls','右のベルはアラーム、丸い矢印は更新、本のアイコンはマニュアルです。設定の「言語」で3画面の表示を一緒に切り替えます。小型から設定を押すと標準画面の設定が開きます。','The bell opens Alarms, the circular arrow refreshes data and the book opens this guide. Settings → Language changes all three modes. Mini opens settings in Standard.'],
 ['全画面・終了','Full screen and exit','デラックスは1980×1080以上の横長画面を想定しています。モニターのアイコンで表示先を選びます。Escで全画面を解除、F11で切り替えます。−で収納し、トレイの終了でアプリを閉じます。','Deluxe is designed for landscape screens of 1980×1080 or larger. Use the monitor to select a display. Esc leaves full screen and F11 toggles it. The minus button hides the app. Choose Quit in the tray to exit.'],
 ['Windows版の起動','Windows startup','Windows x64用のAI UsageのEXEをダブルクリックします。展開中は少しお待ちください。バッチ操作や音声の追加ダウンロードは不要です。','Double-click the AI Usage EXE for Windows x64 and allow time for extraction. No batch file or separate voice download is needed.']]],
 ['設定と配置','Settings and layout',[
 ['確定と取消','Apply or cancel','設定は右上の設定ボタン、またはCtrl＋, で開きます。「確定」で保存し、×かEscで変更を破棄します。小型からは標準の設定が開きます。','Open Settings or press Ctrl + comma. Apply saves changes. The × button or Esc discards edits. Mini opens Standard settings.'],
 ['配色と言語','Appearance and language','自動はWindowsのライト・ダーク設定に追従します。配色と表示言語は3モード共通です。固定する場合はライトかダークを選びます。','Auto follows Windows. Choose Light or Dark to override it. Appearance and language apply across all three modes.'],
 ['表示の整理','Arrange panels','見出しを別のパネルにドラッグして位置を交換します。矢印で非表示にし、上の「表示」でチェックして確定すると戻せます。矢印にフォーカスしてAlt＋左右でも移動できます。設定の「配置をリセット」→「確定」で元に戻します。','Drag a heading onto another panel to swap them. Hide with the chevron. Restore via Panels → check → Apply. Focus the chevron and press Alt + Left or Right to move. Use Settings → Reset layout → Apply to restore defaults.'],
 ['Google アカウント','Google account','Antigravityと同じGoogleアカウントを使えます。予定の読み取りにはCodex側で別途Googleカレンダーの連携を許可します。接続済みなら再入力は不要です。予定以外は未接続でも使えます。','You can use the Google account used for Antigravity. Authorize Google Calendar separately in Codex. Connected users need no new sign-in. Other features work without Calendar.']]],
 ['予約と電源','Scheduling and power',[
 ['次の通知','Next alert','デラックスの時計の横に、最も早い予約の時刻と残り時間を表示します。押すと一覧が開きます。タイマーと再通知も対象です。','The Deluxe clock shows the next alert and countdown. Click to open the list. Timers and snoozed alarms are included.'],
 ['指定日と祝日','Dates and holidays','「指定日に1回」で未来の日時を選びます。日本の祝日を除外すると、毎日・月〜金・次の1回は次の対象日に鳴ります。収録は2027年まで。タイマーは除外しません。','Choose On a date for a future alert. Skip Japanese holidays moves recurring and next-time alarms to an eligible day. Coverage ends in 2027. Timers are unaffected.'],
 ['再生と再通知','Playback and snooze','「声を聴く」は入力文を再生し、再度押すと止まります。「セットで試聴」は音と声を1回確認できます。順序と回数は予約ごとに選択。再通知は1・3・5・10・15・30分です。','Hear voice reads your text. Press again to stop. Preview alert plays one cycle. Choose an order, repeat count and snooze interval of 1, 3, 5, 10, 15 or 30 minutes per alert.'],
 ['スリープ抑止','Keep awake','初期値はオフ。設定から予約中のみ、または起動中は画面も消さない設定を選び、確定します。手動スリープ・電源断・終了中は通知できません。','Off by default. Choose to keep the PC awake for alarms or keep the display on while running. Apply to save. Alerts cannot run during manual sleep, shutdown or after exit.']]],
 ['時計と予定','Clock and calendar',[
 ['タイムゾーン','Time zone','時計横の地域表示、または設定から変更します。初期値はPCと同じです。時計、予定、利用枠の更新とアラームが選択した地域に従います。夏時間も反映します。','Use the time zone beside the clock or open Settings. The default follows your PC. The clock, events, quota timestamps and alarms follow the selected region, including daylight saving time.'],
 ['日付と時刻','Formats','設定で西暦・和暦、日英の曜日、12時間制・24時間制を個別に選べます。表示言語を変えてもこの設定は残ります。','Set Gregorian or Japanese era years, Japanese or English weekdays and a 12 or 24-hour clock independently. Language changes preserve these choices.'],
 ['Google カレンダー','Google Calendar','登録済みのCodex連携からメイン予定表の先月・今月・来月を読み取ります。右に今日と明日の予定を表示します。青い点は予定のある日です。日付を選ぶとその日と翌日に切り替わり、「今日」で戻ります。予定名は初期状態で表示され、目のボタンで隠せます。','The existing Codex connection reads the previous, current and next months from your primary calendar. The right panel shows today and tomorrow. Choose a date for that day and the next. Select Today to return. Cyan dots mark events. Titles are visible by default. The eye control hides them.'],
 ['日本の祝日','Japanese holidays','◆は日本の祝日と休日です。日付を押すと名称が出ます。内閣府の1955〜2027年の公表分を収録しています。予定の同期がなくても利用できます。','Diamonds mark Japanese holidays, including substitute holidays. Select one to see its name. Cabinet Office data covers 1955–2027 and works offline.']]],
 ['アラーム','Alarms',[
 ['登録','Set an alarm','ベルを押して時刻と繰り返しを選び、必要ならラベルを入れます。繰り返しは1回・毎日・月〜金です。次の該当時刻から鳴ります。タイマーは時・分・秒を指定して「開始」。合計24件までです。','Use the bell to select a time, recurrence and optional label. Choose Once, Daily or Mon–Fri. The next matching time is used. For a timer, enter hours, minutes and seconds, then Start. Limit of 24 combined.'],
 ['音声と試聴','Sound and voice','「声を聴く」は声だけ、下の▶は通知音と声を矢印の順に1回再生します。試聴では登録されません。「追加」または「開始」で予約します。','Hear voice previews speech alone. The lower ▶ plays the tone and voice once in the displayed order. Previewing saves nothing. Choose Add or Start to schedule.'],
 ['通知','Notification','時刻になると中央のCGの色が変わり通知が開きます。停止または設定した間隔で再通知を選べます。再生は1回・3回・停止までから選びます。スリープやアプリ終了中は発報しません。','At the scheduled time, the orb changes color and a notification opens. Stop or snooze for your chosen interval. Choose once, three times or until stopped. The app cannot alert while closed or while the PC sleeps.'],
 ['音声合成','Speech synthesis','内蔵のkome（3種類は同じ声）と、このPCにあるWindowsの日本語音声から選びます。「声を聴く」で比較できます。選んだ声が使えない場合は画面でお知らせします。','Choose bundled kome (three sizes of one voice) or an installed Japanese Windows voice. Compare with Hear voice. If a voice becomes unavailable, an error appears on screen.']]],
 ['数値の見方','Understanding readings',[
 ['利用枠','Quotas','残り20%未満を警告色で示します。行を押すと取得元とリセット時刻、並べ替えが開きます。15分以上前の値は外し、T3からの補完値に印を付けます。','Quotas below 20% use a warning color. Open a row for the source, reset time and reordering. Readings older than 15 minutes are omitted. T3 fallback readings are labeled.'],
 ['実行履歴','Activity','直近24時間に開始したT3処理を集計します。完了率は完了÷（完了＋失敗）です。中央値とP95は完了処理の所要時間で、ツールや入力待ちも含みます。','Runs started in the last 24 hours are counted. Success is completions divided by completions plus failures. Median and P95 include tools and waiting time for completed runs.'],
 ['トークン','Tokens','T3の7日分はUTC基準です。キャッシュ込み・除外は日別とモデル別の双方に適用されます。取得できない集計元は含みません。請求額への換算は行いません。','The seven-day T3 window uses UTC. The cache switch affects daily and model totals. Unavailable sources are excluded. Counts are not converted to billing amounts.'],
 ['PC情報','PC telemetry','グラフの下に温度、電力、通信量などを表示します。「全項目」でグラフと4つの表を一覧表示。広い画面では右側が2段に広がります。「標準に戻す」で元の配置に戻ります。GPUの元値が整数のとき小数部は00です。Strataはローカル接続状態を表示します。','See temperature, power and traffic below the graphs. All sensors combines graphs and four tables across two rows on wide screens. Select Restore layout to return. Integer GPU readings end in .00. Strata reports local connectivity.']]],
 ['診断と連携','Diagnostics and MCP',[
 ['コンソール表示','Visible panels','「表示 8/8」か設定の「コンソール表示」で表示項目を選びます。設定から開いたときは、設定側でも確定します。×で取り消せます。','Choose Panels in the header or Visible panels in Settings. When starting in Settings, apply there too. The × button cancels.'],
 ['診断ログ','History','設定 → 診断・MCP で記録をオンにして確定。デラックス表示中に15秒ごとにPC負荷、AI利用状況と取得失敗を記録。直近7日分（UTC）をPC内に保存します。','In Settings → Diagnostics & MCP, enable recording and apply. Deluxe records load, usage and failed readings every 15 seconds for seven UTC days on this PC.'],
 ['障害調査','Incident report','PCの現地時刻で指定した前後5分、空欄なら直近10分を「時系列で見る」で確認。「変化のみ」「要確認」で絞り、必要ならコピーします。空白だけでは原因を断定できません。','Choose PC local time for ±5 min or leave blank for the last 10 min. Open Timeline, filter Changes or Review, and check before copying. Gaps alone do not prove a crash.'],
 ['MCP接続','MCP access','どちらも初期値はオフ。許可を確定後に再度開き、接続設定を信頼するAIだけに登録します。認証キーは非公開です。現在値と記録中の履歴のみ読み取れます。','Both options start off. Apply, reopen, and copy settings into a trusted local client. Keep the key private. Read-only access covers current data and history while logging.']]],
 ['接続と管理','Accounts and support',[
 ['再ログイン','Sign in again','デラックスの設定から「アカウント・更新設定」を開くと標準画面が開きます。対象サービスの再ログインを選び、公式の認証画面で操作します。Grok Buildも同じ入口です。','In Deluxe, choose Settings → Accounts & updates to open Standard. Select the service and complete sign-in through its official flow. Grok Build uses the same entry point.'],
 ['Claude Code','Claude Code','ターミナル版CLIのstatusLineから取得します。設定で連携を選んでからCLIで利用します。既存のカスタム設定があるときは案内に従って連携コードを組み込みます。','Usage comes from the terminal CLI statusLine. Enable the integration and use Claude Code. If you have a custom statusLine, follow the in-app instructions to integrate the snippet.'],
 ['データの更新','Data updates','更新ボタンで残量と予定を再取得できます。反映待ちの場合は提供元の通知を確認します。デラックスの予定とトークンは約5分ごと、PCは約2.5秒、通信量とドライブは約10秒ごとに取得します。','Refresh requests new values. Pending means the provider has not reported data yet. Deluxe refreshes events and tokens about every five minutes, PC sensors every 2.5 seconds and drives and network about every 10 seconds.'],
 ['出典・ライセンス','Sources and licenses','内閣府「国民の祝日」CSVを加工。kome-ttsはApache License 2.0。ライセンスと帰属は同梱のdocs/kome-ttsに収録しています。','Adapted from the Cabinet Office holiday CSV. The bundled kome-tts engine is under Apache License 2.0. See docs/kome-tts for notices and licenses.']]]
]
export function markup(){
 return sections.map(([ja,en,items],i)=>'<article><div class="guideTitle"><b>AI Usage</b>　/　1.7.7　　0'+(i+1)+'　　'+ja+'　·　'+en+'</div>'+items.map(([j,e,a,b])=>'<div class="guidePair"><div><h3>'+j+'</h3>'+a+'</div><div lang="en"><h3>'+e+'</h3>'+b+'</div></div>').join('')+'</article>').join('')
}
export function openGuide(){
 const d=document.createElement('dialog')
 d.className='guideDialog'
 d.innerHTML='<div class="guideHead"><h2>操作ガイド · Manual</h2><button type="button">閉じる / Close</button></div>'+markup()
 d.querySelector('button').onclick=()=>d.close()
 d.onclose=()=>d.remove()
 document.body.append(d);d.showModal()
}
