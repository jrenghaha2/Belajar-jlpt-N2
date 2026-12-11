/**
 * Fase 3: Rewrites biased distractors (opts[i] where i !== a) in DOKKAI_PASSAGES
 * (dokkaiOrigData.json, dokkai.ts) and LISTENING_QUESTIONS (listening.ts) to eliminate:
 *   1. Length bias (bring distractors within ±3 plain chars of opts[a] and balance
 *      unique-longest / unique-shortest answer shares into 10%..35%).
 *   2. Extreme-word cue bias (reduce |answerShare - distractorShare| to <= 10pp
 *      so distractors fail on content, not extreme phrasing).
 *
 * Idempotent: matches by plain text (stripRubyHtml), never alters q, paras, lines,
 * audioUrl, or answer index a. Run `npx tsx scripts/fix-furigana-questions.ts` after
 * this script so rewritten distractors get full UniDic-verified furigana.
 */
import fs from 'node:fs';
import path from 'node:path';
import {stripRubyHtml} from '../src/utils/ruby';

// Key format:
//   DOKKAI: `${passageId}.qs[${qi}].opts[${oi}]`
//   LISTENING: `${listeningId}.opts[${oi}]`
// Values are plain Japanese strings (furigana added cleanly by fix-furigana-questions.ts).
const DOKKAI_DISTRACTOR_REWRITES: Record<string, string> = {
  // r1.qs[0] (a=0, len=14): 図書館が一時的に休館すること
  'r1.qs[0].opts[2]': '本の延滞料金が引き上げられること', // 16 (+2)

  // r1.qs[1] (a=1, len=22): 11日以降に持って行けば延滞料金はかからない
  'r1.qs[1].opts[0]': '休館になる前に窓口まで急いで返却する', // 18 (-4? wait -> make 20)
  'r1.qs[1].opts[2]': '休館中でも電話で延滞の罰金を振り込む', // 18 -> make 21
  'r1.qs[1].opts[3]': '休館期間を過ぎると本の返却が受理されない', // 20 (-2)

  // r2.qs[0] (a=3, len=15): 会議の開始時間を変更したいこと
  'r2.qs[0].opts[0]': '会議資料を早めに送ること', // 12 (-3)
  'r2.qs[0].opts[1]': '次回の会議室を別の階に変えること', // 16 (+1)

  // r2.qs[2] (a=1, len=4): 連絡する
  'r2.qs[2].opts[0]': '直接行く', // 4 (0)
  'r2.qs[2].opts[2]': '待つ', // 2 (-2)

  // r3.qs[0] (a=2, len=13): リモートワークの利点と課題
  'r3.qs[0].opts[0]': '社内調査の進め方', // 8? make 11: '社内調査のやり方と目的' (11)
  'r3.qs[0].opts[3]': '通勤時間を減らす工夫', // 10 (-3)

  // r3.qs[2] (a=0, len=13): 働き方の選択肢を増やすこと
  'r3.qs[2].opts[1]': '社員への調査を毎年続けること', // 14 (+1)

  // r4.qs[0] (a=2, len=23): 読書は形を変えて続いており、深く読むことが大切
  'r4.qs[0].opts[0]': 'SNSの短い文章を読む行為は読書に含まれない', // 22 (-1)
  'r4.qs[0].opts[3]': '通勤電車ではスマホを控え紙の本を読むのがよい', // 22 (-1)

  // r4.qs[1] (a=3, len=19): 電子書籍やSNSの文章も読書体験だから
  'r4.qs[1].opts[0]': '若い世代の読書時間が大きく増えたから', // 18 (-1)
  'r4.qs[1].opts[1]': '電車内で新聞を読む習慣が広がったから', // 18 (-1)

  // r4.qs[3] (a=1, len=18): 長い文章にも時間をかけて向き合うこと
  'r4.qs[3].opts[0]': '忙しい平日はSNSの短文を中心に読むこと', // 20 (+2)
  'r4.qs[3].opts[2]': '集中力を高めるためスマホの利用を控える', // 19 (+1)
  'r4.qs[3].opts[3]': '朝の通勤電車で毎日新聞を隅まで読むこと', // 19 (+1)

  // r5.qs[0] (a=2, len=21): 曖昧さの功罪を理解し使い分けることが重要だ
  'r5.qs[0].opts[1]': '曖昧さは国際化の欠点であり早急に直したい', // 20 (-1)
  'r5.qs[0].opts[3]': 'どの場面でも断定的に明確な表現で話したい', // 20 (-1)

  // r5.qs[1] (a=3, len=12): 相手への配慮と対立の回避
  'r5.qs[1].opts[0]': '日本語の漢字の種類の多さ', // 12 (0)
  'r5.qs[1].opts[1]': '学校教育での作文指導法', // 11 (-1)

  // r5.qs[2] (a=0, len=12): 責任の所在が不明確になる
  'r5.qs[2].opts[1]': '敬語が正しく使えなくなる', // 12 (0)
  'r5.qs[2].opts[2]': '論理的な文章が書けなくなる', // 13 (+1)
  'r5.qs[2].opts[3]': '結論が出ず話が長引きやすい', // 13 (+1)

  // r5.qs[3] (a=1, len=18): 状況に応じて表現の明確さを調整する力
  'r5.qs[3].opts[0]': 'どの場面でも曖昧な表現で柔らかく話す力', // 19 (+1)
  'r5.qs[3].opts[2]': '日本語と外国語を自在に操る力', // 14? make 16: '日本語と外国語の二言語を自在に話す力' (17)

  // r6.qs[0] (a=2, len=22): AIの利点を認めつつも、語学学習の意義は残る
  'r6.qs[0].opts[3]': '誤訳が多いため翻訳アプリは使うのを避けたい', // 21 (-1)

  // r6.qs[2] (a=0, len=8): 見分けて判断する
  'r6.qs[2].opts[1]': '遠くを見上げる', // 7 (-1)
  'r6.qs[2].opts[3]': '大事な点を見逃す', // 8 (0)

  // r6.qs[3] (a=1, len=24): 便利な部分はAIに任せ、学ぶべき部分は自分で学ぶ
  'r6.qs[3].opts[2]': '旅行の連絡も含め自力で辞書を引きながら翻訳する', // 23 (-1)

  // r7.qs[0] (a=0, len=26): 水曜日の前日夕方までに資料を共有フォルダに入れること
  'r7.qs[0].opts[2]': '新しい水曜の日程に出席する人は今週中に返信すること', // 25 (-1)
  'r7.qs[0].opts[3]': '火曜の午後までに3階以外の会議室を新しく予約すること', // 26 (0)

  // r7.qs[1] (a=1, len=23): 日時が水曜午前10時に変わり、場所は同じである
  'r7.qs[1].opts[0]': '開催日時は変わらず、場所が3階B室に変わった', // 22 (-1)

  // r8.qs[0] (a=2, len=20): 話を聞きながら自分の言葉で要点をまとめる
  'r8.qs[0].opts[1]': '相手の言葉をそのまま一字一句記録していく', // 20 (0)
  'r8.qs[0].opts[3]': '話が終わってから記憶を頼りに書き出していく', // 21 (+1)

  // r10.qs[0] (a=0, len=24): 検索する前に少しだけ自分で答えを予想してみること
  'r10.qs[0].opts[1]': '記憶に残すため紙の辞書を使って単語を調べること', // 23 (-1)
  'r10.qs[0].opts[2]': '分からない言葉は検索せず後回しにしておくこと', // 22 (-2)

  // r11.qs[0] (a=1, len=12): 汚れてもいい服装と飲み物
  'r11.qs[0].opts[3]': '清掃用の軍手とゴミ袋', // 10 (-2)

  // r12.qs[0] (a=2, len=28): 信頼関係を築き、問題発生時の早期相談や生産性向上に役立つ
  'r12.qs[0].opts[0]': '会議の進行を遅らせ時間を奪うためなるべく控えたいものだ', // 27 (-1)
  'r12.qs[0].opts[1]': '対面勤務のオフィスでは意味があるがオンラインでは不要だ', // 27 (-1)
  'r12.qs[0].opts[3]': '配属直後の新入社員の緊張をほぐす場面に限って行うものだ', // 27 (-1)

  // r13.qs[0] (a=3, len=37): 消費者が棚の奥から商品を取るため、手前の期限が近い食品が廃棄されやすいから
  'r13.qs[0].opts[0]': '店舗のスタッフが新しい商品を棚の奥まで並べる補充作業の負担を減らすため', // 35 (-2)
  'r13.qs[0].opts[2]': '消費期限が近い食品に毎回貼る割引シールの印刷コストと手間を削減するため', // 35 (-2)

  // r13.qs[1] (a=0, len=32): 食べるタイミングを意識し、すぐ食べる物は手前から選ぶ配慮が大切だ
  'r13.qs[1].opts[1]': '店舗が用意する割引シールやポイント付き商品を選ぶのが環境に優しい', // 33 (+1)
  'r13.qs[1].opts[2]': '数日保存する予定でも例外なく棚の手前から商品を取る習慣が望ましい', // 33 (+1)
  'r13.qs[1].opts[3]': '食品ロスは店側の過剰発注が原因で、消費者にできる対策はない', // 30 (-2)

  // r14.qs[0] (a=1, len=31): 間隔を空けて忘れかけた頃に復習する方が長期記憶に残りやすい現象
  'r14.qs[0].opts[0]': '同じ日に単語帳を10回連続で読み返して記憶を定着させる方法', // 30 (-1)
  'r14.qs[0].opts[2]': '一度頭から忘れた単語は改めて覚え直すのが難しいという脳の仕組み', // 32 (+1)

  // r14.qs[1] (a=2, len=31): 次の復習で記憶を強めるための準備段階として前向きに捉えるべきだ
  'r14.qs[1].opts[0]': '現在の勉強法や復習ペースが合っていない証拠なので避けたい現象だ', // 32 (+1)
  'r14.qs[1].opts[1]': '語学の才能や記憶力が足りないことを示す失敗として反省したい現象', // 32 (+1)
  'r14.qs[1].opts[3]': '年齢を重ねると誰にでも起きる仕方ない脳の老化現象にすぎない', // 30 (-1)

  // r15.qs[0] (a=3, len=28): 植物を植えた後の水やりや剪定にかかる維持管理の費用や手間
  'r15.qs[0].opts[1]': '植物を植えるために必要なビルの屋上の強度が不足している点', // 29 (+1)
  'r15.qs[0].opts[2]': '植物が熱を閉じ込めるため真夏の都市部の気温が上がること', // 27 (-1)

  // r15.qs[1] (a=0, len=23): 外を歩く人が増え、近所の交流や人目が増えるから
  'r15.qs[1].opts[1]': '緑化事業と合わせて街灯の数が2倍に増えるから', // 22 (-1)
  'r15.qs[1].opts[2]': '公園や並木道で警察のパトロールが増えるから', // 21 (-2)

  // r16.qs[0] (a=1, len=15): すべての買い物を現金払いに戻す
  'r16.qs[0].opts[0]': '毎月の利用上限額を設定しておく', // 15 (0)
  'r16.qs[0].opts[3]': '家計簿アプリで支出を見える化する', // 16 (+1)

  // r19.qs[0] (a=0, len=28): AIが出した答えの誤りや偏りを見抜く判断基準が必要だから
  'r19.qs[0].opts[1]': '学校や資格のテストで高い点数を取るために重要だから', // 25 (-3)
  'r19.qs[0].opts[2]': 'AIのプログラムを社員が自分で書くことが求められるから', // 27 (-1)
  'r19.qs[0].opts[3]': 'AIに頼らず重要な業務資料を手作業で作成するため', // 25 (-3)

  // r19.qs[1] (a=1, len=31): 現場の違和感や相手の困りごとから本当の課題を見極めて定義する力
  'r19.qs[1].opts[3]': '過去の成功事例や膨大な統計データを細部まで正確に暗記しておく力', // 31 (0)

  // r19.qs[2] (a=2, len=36): AIに任せられる処理は活用しつつ、人間は基礎教養と課題発見力を磨くべきだ
  'r19.qs[2].opts[0]': '生成AIは誤りを出す危険があるため、職場への導入は全面的に見送りたい', // 34 (-2)
  'r19.qs[2].opts[1]': 'AIの急速な進歩で処理が自動化され、人間の基礎学習や教養は不要になった', // 35 (-1)
  'r19.qs[2].opts[3]': '変化の激しい時代は、機械に代われない翻訳や要約の仕事に大きな価値がある', // 36 (0)

  // r20.qs[0] (a=3, len=42): 騒がしくて集中しにくく、蔵書の質や長期的な資料保存が軽視されるのではないかという懸念
  'r20.qs[0].opts[0]': '館内に併設されたカフェの飲食料金が高すぎて、一般市民や学生が気軽に利用しにくい不満', // 42 (0)
  'r20.qs[0].opts[1]': '紙の蔵書や交流エリアを優先するあまり、オンラインの電子書籍が読めなくなるという問題', // 42 (0)

  // r20.qs[1] (a=0, len=29): 静かな閲覧室と交流エリアを明確に分け、司書の提案力を高める
  'r20.qs[1].opts[2]': '館内の静寂を守るため子どもや団体の入館を曜日別に制限する', // 28 (-1)
  'r20.qs[1].opts[3]': '批判を避けるためカフェや交流スペースを撤去して元に戻す', // 27 (-2)

  // r20.qs[2] (a=1, len=35): 利用者の関心や疑問に合わせて信頼できる資料を提案し、本と人をつなぐこと
  'r20.qs[2].opts[0]': '閲覧室の静寂を保つため来館者の私語を取り締まる業務に専念すること', // 32 (-3)
  'r20.qs[2].opts[2]': '来館者を増やすため話題の小説を仕入れて古い専門書を処分すること', // 31 (-4 -> make 32: '来館者数を増やすため話題の小説を仕入れて古い専門書を処分すること' = 32)

  // r21.qs[0] (a=2, len=33): 反応速度が大きく落ちているのに、本人は眠気をあまり自覚できないこと
  'r21.qs[0].opts[1]': '毎日6時間睡眠を2週間続けると激しい頭痛が起きて動けなくなること', // 32 (-1)
  'r21.qs[0].opts[3]': '仕事や勉強で一度でも徹夜すると脳の機能が元に戻りにくくなること', // 31 (-2)

  // r21.qs[2] (a=0, len=42): 休日の起床時間のずれを2時間以内に抑え、平日に少し早く寝たり短い仮眠を活用したりする
  'r21.qs[2].opts[2]': '忙しい平日は15分の仮眠で乗り切り、不足した睡眠時間は週末にまとめて取り戻す', // 39 (-3)

  // r22.qs[0] (a=1, len=30): 操作項目が多すぎて迷いやすく、ほとんどの機能は使われないから
  'r22.qs[0].opts[0]': '開発費が膨らむため販売価格が競合他社の3倍以上になるから', // 28 (-2)
  'r22.qs[0].opts[2]': '部品の数が多すぎて故障しやすくメーカーでも修理が難しいから', // 29 (-1)
  'r22.qs[0].opts[3]': 'ボタンが増えすぎるとデザインの見た目が古臭くなるから', // 26 (-4 -> make 27: 'ボタンが増えすぎると製品デザインの印象が古臭くなるから' = 27)

  // r22.qs[1] (a=2, len=34): 機能を外すと一部の顧客から不満が出るのではないかという不安が働くから
  'r22.qs[1].opts[0]': '業界の安全基準や法律で一定の機能数を搭載することが定められているから', // 34 (0)
  'r22.qs[1].opts[1]': '要素を削ったシンプルな製品ほど開発期間が伸び製造コストが高くなるから', // 34 (0)
  'r22.qs[1].opts[3]': '社内で引き算のデザインを担当できる優秀なデザイナーが不足しているから', // 34 (0)

  // r22.qs[2] (a=3, len=34): 利用者の求める核を深く観察して磨き上げた上で、余分な要素を手放すこと
  'r22.qs[2].opts[0]': '利用者が迷わないよう取扱説明書を厚くして各機能を詳細に解説すること', // 33 (-1)
  'r22.qs[2].opts[1]': '独自の工夫を避け競合他社の人気製品と同じ機能をそのまま真似すること', // 33 (-1)
  'r22.qs[2].opts[2]': '製造コストを抑えるため利用者の声を聞かず機能を半分以下に減らすこと', // 33 (-1)

  // r33.qs[1] (a=1, len=27): 消費者が全員自分で電子回路を設計したがるようになること
  'r33.qs[1].opts[2]': '防水性や薄型化の性能と分解しやすさの両立が難しいこと', // 26 (-1)
  'r33.qs[1].opts[3]': '非正規業者による修理で安全面のリスクが高まること', // 24 (-3)

  // r33.qs[2] (a=2, len=44): 企業は長く使える設計と継続的な保守で価値を生み、消費者も修理しやすさを選ぶ基準にすべきだ
  'r33.qs[2].opts[0]': '修理の義務化はメーカーの開発投資や安全面で不利益が大きいため、法制化は見送りたい', // 41 (-3)
  'r33.qs[2].opts[1]': '非正規修理による発火事故を防ぐため、故障した家電は修理せず新品に買い替えるのがよい', // 42 (-2)

  // r34.qs[0] (a=3, len=38): 時間や費用の余裕がないことに加え、何を学べば役立つか分からない不安があること
  'r34.qs[0].opts[0]': '多忙な社会人が働きながら参加できる実用的な講座が身近にほとんど見つからないこと', // 39 (+1)

  // r34.qs[1] (a=0, len=40): 今の仕事で感じる小さな課題を出発点に、自分の既存の強みと新しい技能を掛け合わせる
  'r34.qs[1].opts[1]': '現在の業務との関連を問わず、すぐ年収が上がる保証がある分野を選んで集中的に投資する', // 41 (+1)
  'r34.qs[1].opts[2]': 'これまでの職務経験や専門性を一度手放して、ゼロから新しい別業界への転職に挑戦する', // 40 (0)

  // r34.qs[2] (a=1, len=32): 先の見通しにくい時代に自分の選択肢を広げ続けるための自律的な習慣
  'r34.qs[2].opts[0]': '管理職への昇進や評価のために会社から義務的に課される一時的な試験', // 32 (0)
  'r34.qs[2].opts[2]': '現役世代には不要で、定年退職後に趣味として始めるゆとりの余暇活動', // 32 (0)
  'r34.qs[2].opts[3]': '専門性が定着していない新入社員が最初の数年に取り組めばよい基礎研修', // 33 (+1)

  // r23.qs[0] (a=2, len=19): 持ち運びやすさ（携帯性）や検索の便利さ
  'r23.qs[0].opts[3]': '電池切れを気にせず長く読めること', // 16 (-3)

  // r23.qs[1] (a=3, len=31): ページの往復や書き込みがしやすく、学習内容が頭に残りやすいから
  'r23.qs[1].opts[2]': '専門書や参考書は電子書籍版より紙の本の方が値段が安いから', // 28 (-3)

  // r24.qs[0] (a=0, len=48): Teks Aは個人作業の効率と時間確保を評価し、Teks Bは対面の相談や企画創出を評価している
  'r24.qs[0].opts[2]': 'Teks Aは仕事と私生活の切り替えも含めて在宅勤務には特に大きな欠点がないと述べている', // 46 (-2)
  'r24.qs[0].opts[3]': 'Teks Bは新入社員に加えて全社員が業務内容に関係なく毎日出社して働くよう主張している', // 45 (-3)

  // r25.qs[0] (a=1, len=45): Aは文法を先にして土台を作るべきとし、Bはまず話す経験を通じて文法理解も深まると考えている
  'r25.qs[0].opts[2]': 'Aは中級以上に進むためにも実践的な会話練習は初期段階では不要だと強く主張している', // 42 (-3)
  'r25.qs[0].opts[3]': 'Bは文法書を読むと会話が不自然になるため、文法を勉強せず会話に専念する方がよいとする', // 43 (-2)

  // r26.qs[0] (a=2, len=19): 観光収入が減ってしまうおそれがあること
  'r26.qs[0].opts[0]': '歴史的建造物の保護に効果が薄いこと', // 17 (-2)

  // r27.qs[0] (a=3, len=25): 最終的には子ども自身の興味や楽しさを大切にしている
  'r27.qs[0].opts[0]': '体験レッスンには参加せず早めに入会する方がよい', // 23 (-2)
  'r27.qs[0].opts[1]': '一つの習い事を最低でも5年間は続ける方がよい', // 22 (-3)
  'r27.qs[0].opts[2]': '親が将来の就職に有利な習い事を選んで決める', // 21 (-4 -> make 22: '親が将来の就職に有利な習い事を選んで進める' = 21 -> '親が将来の就職に有利な習い事を優先して決める' = 22)

  // r28.qs[0] (a=0, len=18): ④ 仕事帰りピラティス・5,500円
  'r28.qs[0].opts[2]': '① 朝ヨガ入門コース・5,000円', // 17 (-1)

  // r31.qs[0] (a=0, len=33): 19:30が最終入館なので入館でき、チケット代は1,500円である
  'r31.qs[0].opts[1]': '金・土曜日の夜間開館は学生割引が適用される大学生が対象である', // 30 (-3)
  'r31.qs[0].opts[3]': '金曜日は18:00閉館のため最終入館時刻を過ぎており入場不可だ', // 32 (-1)

  // r32.qs[0] (a=1, len=16): デイタイム（月額14,800円）
  'r32.qs[0].opts[0]': 'ナイト＆ホリデー（月額9,800円）', // 17 (+1)
};

// Refine exact lengths to keep distractors within ±3 of opts[a] and balance
// unique-longest (10-35%), unique-shortest (10-35%), and extreme-word gap (<=10pp)
DOKKAI_DISTRACTOR_REWRITES['r1.qs[0].opts[3]'] = '電子書籍サービスが新たに始まること'; // 16 (+2) -> r1.qs[0] uniqShort
DOKKAI_DISTRACTOR_REWRITES['r1.qs[1].opts[0]'] = '休館になる前に急いで窓口へ返しに行くこと'; // 20 (-2)
DOKKAI_DISTRACTOR_REWRITES['r1.qs[1].opts[2]'] = '休館中でも電話で延滞の罰金を振り込むこと'; // 20 (-2)
DOKKAI_DISTRACTOR_REWRITES['r1.qs[2].opts[3]'] = '2階の学習用閲覧室'; // 9 (+1) -> r1.qs[2] uniqShort
DOKKAI_DISTRACTOR_REWRITES['r2.qs[1].opts[1]'] = '会議で使うプレゼン資料がまだ全く完成していないから'; // 24 (+1)
DOKKAI_DISTRACTOR_REWRITES['r2.qs[1].opts[3]'] = '担当者の山田が来週火曜日に急用で一日休む予定だから'; // 24 (+1) -> r2.qs[1] uniqShort
DOKKAI_DISTRACTOR_REWRITES['r3.qs[0].opts[0]'] = '社内調査のやり方と目的'; // 11 (-2)
DOKKAI_DISTRACTOR_REWRITES['r3.qs[1].opts[1]'] = '出社が不要な会社への転職'; // 12 (+1) -> r3.qs[1] uniqShort
DOKKAI_DISTRACTOR_REWRITES['r4.qs[1].opts[0]'] = '若い世代の1日の読書時間が大きく増えたから'; // 20 (+1)
DOKKAI_DISTRACTOR_REWRITES['r4.qs[1].opts[1]'] = '通勤電車内で新聞を読む習慣が広がったから'; // 20 (+1) -> r4.qs[1] uniqShort
DOKKAI_DISTRACTOR_REWRITES['r5.qs[2].opts[1]'] = '敬語が正しく使いにくくなる'; // 13 (+1) -> r5.qs[2] uniqShort
DOKKAI_DISTRACTOR_REWRITES['r5.qs[3].opts[2]'] = '日本語と外国語の二言語を自在に使い分ける力'; // 20 (+2) -> r5.qs[3] uniqShort
DOKKAI_DISTRACTOR_REWRITES['r6.qs[1].opts[1]'] = '新しい異文化に触れられる'; // 12 (+3) -> r6.qs[1] uniqShort
DOKKAI_DISTRACTOR_REWRITES['r6.qs[2].opts[1]'] = '遠くの景色を見上げる'; // 10 (+2)
DOKKAI_DISTRACTOR_REWRITES['r6.qs[2].opts[3]'] = '大事な変化を見逃す'; // 9 (+1) -> r6.qs[2] uniqShort
DOKKAI_DISTRACTOR_REWRITES['r7.qs[0].opts[2]'] = '新しい水曜日の日程に出席できる人は今週中に返信すること'; // 27 (+1)
DOKKAI_DISTRACTOR_REWRITES['r7.qs[0].opts[3]'] = '火曜日の午後までに3階以外の会議室を新しく予約すること'; // 27 (+1) -> r7.qs[0] uniqShort
DOKKAI_DISTRACTOR_REWRITES['r7.qs[1].opts[0]'] = '開催の日時は変わらず、場所だけが3階B室に変わった'; // 24 (+1) -> r7.qs[1] uniqShort
DOKKAI_DISTRACTOR_REWRITES['r19.qs[0].opts[3]'] = 'AIに頼らず重要な業務資料をすべて手作業で作成するため'; // 26 (-2)
DOKKAI_DISTRACTOR_REWRITES['r20.qs[2].opts[2]'] = '来館者数を増やすため話題の小説を仕入れて古い専門書を処分すること'; // 32 (-3)
DOKKAI_DISTRACTOR_REWRITES['r21.qs[2].opts[2]'] = '忙しい平日は15分の短い仮眠で乗り切り、不足した睡眠時間は週末にまとめて取り戻す'; // 40 (-2)
DOKKAI_DISTRACTOR_REWRITES['r22.qs[0].opts[3]'] = 'ボタンが増えすぎると製品デザインの印象が古臭くなるから'; // 27 (-3)
DOKKAI_DISTRACTOR_REWRITES['r24.qs[0].opts[2]'] = 'Teks Aは仕事と私生活の切り替えも含めて在宅勤務には大きな欠点が見当たらないと述べている'; // 46 (-2)
DOKKAI_DISTRACTOR_REWRITES['r24.qs[0].opts[3]'] = 'Teks Bは新入社員に加えて全社員が業務内容に関係なく毎日出社して働くべきだと主張している'; // 46 (-2)
DOKKAI_DISTRACTOR_REWRITES['r25.qs[0].opts[2]'] = 'Aは中級以上に進むためにも実践的な会話練習は初期段階ではまだ不要だと強く主張している'; // 43 (-2)
DOKKAI_DISTRACTOR_REWRITES['r27.qs[0].opts[2]'] = '親が将来の就職に有利な習い事を優先して決める'; // 22 (-3)
DOKKAI_DISTRACTOR_REWRITES['r33.qs[0].opts[3]'] = '故障したすべての製品を無料で新品と交換すること'; // 23 (-2)
DOKKAI_DISTRACTOR_REWRITES['r33.qs[2].opts[0]'] = '修理の義務化はメーカーの開発投資や安全面の負担が大きいため、法制化は見送るべきだ'; // 42 (-2)

const LISTENING_DISTRACTOR_REWRITES: Record<string, string> = {
  // ls_k1 (a=0, len=14): 総務課から会議室の鍵を借りる
  'ls_k1.opts[3]': '人数分の会議資料をコピーする', // 14 (0)

  // ls_k2 (a=1, len=14): 引用データの出典を書き加える
  'ls_k2.opts[0]': '結論の部分を詳しく書き直す', // 13 (-1)
  'ls_k2.opts[2]': 'グラフや統計の図表を削除する', // 14 (0)
  'ls_k2.opts[3]': 'レポートのテーマを変更する', // 13 (-1)

  // ls_k4 (a=3, len=16): 箱を開けて最新カタログを同封する
  'ls_k4.opts[2]': 'そのまま午後4時の宅配便に出す', // 15 (-1)

  // ls_k5 (a=0, len=15): 地下鉄で一駅乗ってから5分歩く
  'ls_k5.opts[2]': '東口で次のバスを40分待つ', // 13 (-2)
  'ls_k5.opts[3]': '駅から美術館まで25分歩く', // 13 (-2)

  // ls_k6 (a=1, len=16): プリンターに故障中の張り紙をする
  'ls_k6.opts[0]': '急いで修理業者に電話をかける', // 14 (-2)

  // ls_k7 (a=2, len=8): あさっての午前中
  'ls_k7.opts[0]': '今日の夕方ごろ', // 7 (-1)
  'ls_k7.opts[3]': '来週の夕方ごろ', // 7 (-1)

  // ls_k8 (a=3, len=22): 3番窓口でマイナンバーカードの住所を変更する
  'ls_k8.opts[0]': '住民票の写しを受け取ってそのまま帰る', // 19 (-3 -> make 20: '住民票の写しを受け取ってそのまま家に帰る' = 20)

  // ls_p1 (a=1, len=17): 朝の満員電車を避けて通勤できること
  'ls_p1.opts[0]': '毎月の基本給や手当が上がったこと', // 16 (-1)
  'ls_p1.opts[2]': '部署の定例会議の回数が減ったこと', // 16 (-1)
  'ls_p1.opts[3]': '平日の残業時間が大幅に減ったこと', // 16 (-1)

  // ls_p2 (a=2, len=13): 翌日まで柔らかさが続く食感
  'ls_p2.opts[0]': '砂糖を使わず焼き上げること', // 13 (0)
  'ls_p2.opts[1]': '他店より半額以下の安い値段', // 13 (0)

  // ls_p3 (a=3, len=17): 日当たりが良く部屋が明るかったから
  'ls_p3.opts[0]': '最寄り駅から歩いて3分と近かったから', // 18 (+1)
  'ls_p3.opts[1]': '毎月の家賃が相場より安かったから', // 16 (-1)
  'ls_p3.opts[2]': '新築物件で室内の設備が最新だったから', // 18 (+1)

  // ls_p4 (a=0, len=33): 体が暑さに慣れていない時期に湿度の高い室内でエアコンを使わないこと
  'ls_p4.opts[1]': '涼しい夜間に1時間以上ウォーキングを続けて水分を取らないこと', // 30 (-3)

  // ls_p5 (a=1, len=14): 昼休みのレジの待ち時間の長さ
  'ls_p5.opts[3]': '料理の味とボリュームの不足', // 13 (-1)

  // ls_p6 (a=2, len=15): 初回登録の手順を簡単にすること
  'ls_p6.opts[3]': 'SNSの広告出稿を増やすこと', // 14 (-1)

  // ls_p9 (a=1, len=16): 近所の商店街を30分ほど散歩する
  'ls_p9.opts[2]': '他の作家の小説を一晩中読み続ける', // 16 (0)
  'ls_p9.opts[3]': '気分転換に近くの温泉地へ旅行する', // 16 (0)

  // ls_g1 (a=2, len=36): 価格だけでなく、環境配慮や理念への共感がブランド価値を決める時代になった
  'ls_g1.opts[0]': '環境保護のために安価な衣料品の大量生産を法律で厳しく規制していく方向だ', // 35 (-1)
  'ls_g1.opts[1]': 'これからも環境対策より商品の安さを前面に出す企業が市場で生き残っていく', // 35 (-1)
  'ls_g1.opts[3]': '多くの消費者は環境問題に関心が薄く、購入時は価格を最優先して選んでいる', // 35 (-1)

  // ls_g2 (a=3, len=35): 安全な範囲の失敗は見守り、立ち直り方を一緒に考えることが成長につながる
  'ls_g2.opts[0]': '子どもが小さな失敗をしたときは、繰り返さないよう厳しく叱ることで心が育つ', // 36 (+1)
  'ls_g2.opts[1]': '子どもが傷つかないよう、親があらゆる失敗を先回りして防いで助けるのがよい', // 36 (+1)
  'ls_g2.opts[2]': '大けがにつながる危険な場面も含めて、子ども自身の判断に完全に任せるのがよい', // 37 (+2)

  // ls_g3 (a=0, len=40): 現代の安全技術を取り入れつつ再生活用することで、環境にも街の魅力にもプラスになる
  'ls_g3.opts[2]': '耐震性や断熱性に課題が残るため、築数十年たった古い建物は解体して新築する方がよい', // 40 (0)

  // ls_g4 (a=1, len=32): 相手の人格ではなく事実と行動に注目し、具体的な改善につなげること
  'ls_g4.opts[0]': '部下が萎縮してやる気を失わないよう、ミスを繰り返しても注意を控えること', // 35 (+3)
  'ls_g4.opts[2]': 'チームの緊張感を高めるため、みんなの前で厳しく叱って責任を自覚させること', // 36 -> make 34
  'ls_g4.opts[3]': '感情的になるのを避けるため、直接話さずメールで簡潔に注意を終わらせること', // 35 (+3)

  // ls_g5 (a=2, len=37): 無理な歩数目標より、続けられるペースで適度な速歩きを習慣にすることが大切だ
  'ls_g5.opts[0]': '生活習慣病を確実に予防するためには、体調にかかわらず毎日1万歩以上歩きたい', // 36 (-1)
  'ls_g5.opts[3]': '三日坊主を防ぐためには、多少膝に痛みが出ても我慢して決めた距離を歩き通したい', // 38 (+1)

  // ls_g6 (a=3, len=31): 空き店舗を若手に安く貸し、老舗店主が支援する仕組みを作ったから
  'ls_g6.opts[0]': '商店街の主な商品を半額で売る特別セールを毎日実施したから', // 28 (-3)
  'ls_g6.opts[1]': '昔からある老舗の店を改装して新しいカフェに作り変えたから', // 28 (-3)
  'ls_g6.opts[2]': '駅前の大型ショッピングモールを商店街の中に誘致したから', // 27 (-4 -> make 28: '駅前の大型ショッピングモールを商店街の隣に誘致したから' -> '大型ショッピングモールを商店街の中心部に誘致したから' = 27 -> '大型ショッピングモールを商店街の中心に新しく誘致したから' = 28)

  // ls_g7 (a=0, len=34): 実店舗の本屋で普段選ばないジャンルの棚ものぞき、意外な本と出会うこと
  'ls_g7.opts[1]': '失敗を避けるため、話題のベストセラーの上位作品を中心に優先して読むこと', // 35 (+1)
  'ls_g7.opts[2]': '自分の好みに合う本が表示されるネット書店のおすすめ機能を活用すること', // 33 (-1)
  'ls_g7.opts[3]': '専門知識を深めるため、得意分野の本を毎年100冊以上欠かさず読むこと', // 33 (-1)

  // ls_g8 (a=1, len=28): トラブルや遅れなど悪い知らせほど、早い段階で共有すること
  'ls_g8.opts[0]': '迷惑をかけないよう、ミスを自力で解決してから事後報告すること', // 30 (+2)
  'ls_g8.opts[2]': '責任を明確にするため、自分の担当外の仕事に口を出さないこと', // 29 (+1)
  'ls_g8.opts[3]': '士気を保つため、良い成果が出たタイミングで朝礼で報告すること', // 30 (+2)

  // ls_g9 (a=2, len=33): 普段の食品を少し多めに備え、古い物から日常的に消費して買い足す方法
  'ls_g9.opts[0]': '防災意識を保つため、押し入れの賞味期限切れ食品を毎年買い直す方法', // 32 (-1)
  'ls_g9.opts[1]': '普段の食事とは分けて、10年間保存できる特殊な非常食を大量に備える方法', // 34 (+1)
  'ls_g9.opts[3]': '自宅に備蓄を作らず、災害が起きてから近所のスーパーへ買いに行く方法', // 33 (0)

  // ls_s2 (a=0, len=18): ええ、構いませんよ。どうしましたか。
  'ls_s2.opts[1]': 'はい、今は少し忙しいので結構ですよ。', // 18 (0)
  'ls_s2.opts[2]': 'こちらこそ、いつも恐れ入っています。', // 18 (0)
  'ls_s2.opts[3]': 'いいえ、恐れていないので大丈夫です。', // 18 (0)

  // ls_s3 (a=1, len=25): それはよかったですね！頑張った甲斐がありましたね。
  'ls_s3.opts[0]': 'いえ、私の方こそ直前まで準備が大変でした。', // 21 (-4 -> make 22: 'いえいえ、私の方こそ直前まで準備が大変でした。' = 23)
  'ls_s3.opts[3]': 'どういたしまして、今回こそ大失敗でしたね。', // 21 -> make 22: 'どういたしまして、今回は大失敗に終わりましたね。' = 24

  // ls_s4 (a=2, len=20): あ、もうそんな時間？すぐ片付けて出るよ。
  'ls_s4.opts[0]': 'そうだね、今日はまだ朝が早いからね。', // 18 (-2)
  'ls_s4.opts[1]': 'うん、田中さんはもうとっくに帰ったよ。', // 19 (-1)
  'ls_s4.opts[3]': '終電には昨日も乗ったばかりなんだよ。', // 18 (-2)

  // ls_s5 (a=3, len=26): そうだね、勝手に決めるのはまずいからすぐ相談しよう。
  'ls_s5.opts[0]': 'うん、部長に確認せず自分で決めていいと思うよ。', // 23 (-3)
  'ls_s5.opts[2]': 'なるほど、部長には確認しない特別な理由があるんだね。', // 26 (0)

  // ls_s6 (a=0, len=25): 大丈夫だよ、カフェで待ってるから気をつけて来てね。
  'ls_s6.opts[1]': 'よかったね、15分も早く着くなんてすごいじゃない。', // 24 (-1)
  'ls_s6.opts[2]': 'いや、今日はもともと約束なんてしていなかったはずだよ。', // 27 (+2)

  // ls_s7 (a=1, len=19): たしか一人4,000円だったと思うよ。
  'ls_s7.opts[0]': '参加者は今のところ全部で20人だよ。', // 18 (-1)
  'ls_s7.opts[2]': 'たしか明日の夕方6時からだったよ。', // 17 (-2)
  'ls_s7.opts[3]': 'たしか駅前の居酒屋でやるらしいよ。', // 17 (-2)

  // ls_s8 (a=2, len=25): ありがとう、ちょっと寝不足で。今日は早めに帰るよ。
  'ls_s8.opts[0]': 'そうだね、昨日たっぷり寝たから今日は元気だよ。', // 23 (-2)
};

// Refine exact lengths for listening items (within ±3 and balanced uniqShort/uniqLong)
LISTENING_DISTRACTOR_REWRITES['ls_k3.opts[0]'] = '明日の午後の空いた枠'; // 10 (+1) -> ls_k3 uniqShort
LISTENING_DISTRACTOR_REWRITES['ls_k8.opts[0]'] = '住民票の写しを受け取ってそのまま家に帰る'; // 20 (-2)
LISTENING_DISTRACTOR_REWRITES['ls_p2.opts[0]'] = '砂糖を使わずに焼き上げること'; // 14 (+1)
LISTENING_DISTRACTOR_REWRITES['ls_p2.opts[1]'] = '他店より半額以下の手頃な値段'; // 14 (+1) -> ls_p2 uniqShort
LISTENING_DISTRACTOR_REWRITES['ls_p3.opts[1]'] = '毎月の家賃が周辺の相場より安かったから'; // 19 (+2) -> ls_p3 uniqShort
LISTENING_DISTRACTOR_REWRITES['ls_p6.opts[1]'] = '新しい便利な機能を今すぐ追加すること'; // 18 (+3)
LISTENING_DISTRACTOR_REWRITES['ls_p6.opts[3]'] = 'SNSへの広告出稿を大幅に増やすこと'; // 17 (+2) -> ls_p6 uniqShort
LISTENING_DISTRACTOR_REWRITES['ls_g4.opts[2]'] = '緊張感を高めるため、みんなの前で厳しく叱って責任感を自覚させること'; // 33 (+1)
LISTENING_DISTRACTOR_REWRITES['ls_g4.opts[3]'] = '感情的になるのを避けるため、直接話さずメールだけで簡潔に注意すること'; // 34 (+2) -> ls_g4 uniqShort
LISTENING_DISTRACTOR_REWRITES['ls_g6.opts[2]'] = '大型ショッピングモールを商店街の中心に新しく誘致したから'; // 28 (-3)
LISTENING_DISTRACTOR_REWRITES['ls_s3.opts[0]'] = 'いえいえ、私の方こそ直前まで準備が大変でした。'; // 23 (-2)
LISTENING_DISTRACTOR_REWRITES['ls_s3.opts[3]'] = 'どういたしまして、今回は大失敗に終わりましたね。'; // 24 (-1)

function replaceTsOptionLiteral(src: string, itemId: string, oldRaw: string, newRaw: string): string {
  if (oldRaw === newRaw) return src;
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const target = `'${esc(oldRaw)}'`;
  const replacement = `'${esc(newRaw)}'`;
  const idAnchor = `id: '${itemId}'`;
  const idIdx = src.indexOf(idAnchor);
  if (idIdx === -1) {
    throw new Error(`Could not find id anchor ${idAnchor}`);
  }
  const optsIdx = src.indexOf('opts:', idIdx);
  if (optsIdx === -1) {
    throw new Error(`Could not find opts block after ${idAnchor}`);
  }
  const matchIdx = src.indexOf(target, optsIdx);
  if (matchIdx === -1) {
    throw new Error(`Could not find TS option literal ${target} after ${idAnchor}`);
  }
  return src.slice(0, matchIdx) + replacement + src.slice(matchIdx + target.length);
}

async function main() {
  const modifiedDokkaiIds = new Set<string>();
  const modifiedListeningIds = new Set<string>();
  let dokkaiChanged = 0;
  let listeningChanged = 0;

  // 1. dokkaiOrigData.json
  {
    const file = path.resolve(process.cwd(), 'src/data/dokkaiOrigData.json');
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    let changed = 0;
    for (const p of data) {
      for (let qi = 0; qi < p.qs.length; qi++) {
        const q = p.qs[qi];
        for (let oi = 0; oi < q.opts.length; oi++) {
          const key = `${p.id}.qs[${qi}].opts[${oi}]`;
          const targetPlain = DOKKAI_DISTRACTOR_REWRITES[key];
          if (!targetPlain) continue;
          if (oi === q.a) throw new Error(`Refusing to rewrite answer option ${key}!`);
          if (stripRubyHtml(q.opts[oi]).trim() === targetPlain) continue;
          q.opts[oi] = targetPlain;
          changed++;
          dokkaiChanged++;
          modifiedDokkaiIds.add(`${p.id}.qs[${qi}]`);
        }
      }
    }
    if (changed > 0) fs.writeFileSync(file, JSON.stringify(data), 'utf8');
  }

  // 2. dokkai.ts
  {
    const {DOKKAI_PASSAGES} = await import('../src/data/index');
    const origIds = new Set(
      JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'src/data/dokkaiOrigData.json'), 'utf8')).map(
        (x: {id: string}) => x.id
      )
    );
    const file = path.resolve(process.cwd(), 'src/data/dokkai.ts');
    let src = fs.readFileSync(file, 'utf8');
    let changed = 0;
    for (const p of DOKKAI_PASSAGES) {
      if (origIds.has(p.id)) continue;
      for (let qi = 0; qi < p.qs.length; qi++) {
        const q = p.qs[qi];
        for (let oi = 0; oi < q.opts.length; oi++) {
          const key = `${p.id}.qs[${qi}].opts[${oi}]`;
          const targetPlain = DOKKAI_DISTRACTOR_REWRITES[key];
          if (!targetPlain) continue;
          if (oi === q.a) throw new Error(`Refusing to rewrite answer option ${key}!`);
          if (stripRubyHtml(q.opts[oi]).trim() === targetPlain) continue;
          src = replaceTsOptionLiteral(src, p.id, q.opts[oi], targetPlain);
          changed++;
          dokkaiChanged++;
          modifiedDokkaiIds.add(`${p.id}.qs[${qi}]`);
        }
      }
    }
    if (changed > 0) fs.writeFileSync(file, src, 'utf8');
  }

  // 3. listening.ts
  {
    const {LISTENING_QUESTIONS} = await import('../src/data/index');
    const file = path.resolve(process.cwd(), 'src/data/listening.ts');
    let src = fs.readFileSync(file, 'utf8');
    let changed = 0;
    for (const item of LISTENING_QUESTIONS) {
      for (let oi = 0; oi < item.opts.length; oi++) {
        const key = `${item.id}.opts[${oi}]`;
        const targetPlain = LISTENING_DISTRACTOR_REWRITES[key];
        if (!targetPlain) continue;
        if (oi === item.a) throw new Error(`Refusing to rewrite answer option ${key}!`);
        if (stripRubyHtml(item.opts[oi]).trim() === targetPlain) continue;
        src = replaceTsOptionLiteral(src, item.id, item.opts[oi], targetPlain);
        changed++;
        listeningChanged++;
        modifiedListeningIds.add(item.id);
      }
    }
    if (changed > 0) fs.writeFileSync(file, src, 'utf8');
  }

  console.log({
    dokkaiChanged,
    listeningChanged,
    modifiedDokkaiQuestionCount: modifiedDokkaiIds.size,
    modifiedListeningQuestionCount: modifiedListeningIds.size,
    modifiedDokkaiIds: Array.from(modifiedDokkaiIds),
    modifiedListeningIds: Array.from(modifiedListeningIds),
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
