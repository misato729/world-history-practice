import test from 'node:test'
import assert from 'node:assert/strict'
import { MOCK_11_15_ESSAY_PROFILES } from '../server/data/mock-11-15-essay-profiles.ts'
import { getEssayRuleProfile } from '../server/data/essay-rule-profiles.ts'
import { gradeEssay, validateEssayProfile } from '../server/services/essay-scoring.ts'
import { mock1115EssayCases } from './fixtures/mock1115EssayCases.ts'

test('mock 11-15: ten profiles, one per essay question', () => {
  assert.equal(MOCK_11_15_ESSAY_PROFILES.length, 10)
  assert.equal(mock1115EssayCases.length, 10)
  assert.equal(new Set(MOCK_11_15_ESSAY_PROFILES.map(p => p.id)).size, 10)
})

for (const fixture of mock1115EssayCases) {
  const p = MOCK_11_15_ESSAY_PROFILES.find(profile => profile.id === fixture.id)!
  test(`${p.id}: catalog, model answer and 8-point sum`, () => {
    validateEssayProfile(p)
    assert.equal(getEssayRuleProfile(p.id, 1), p)
    assert.equal(getEssayRuleProfile(p.id), p)
    assert.equal(p.elements.reduce((sum, e) => sum + e.points, 0), 8)
    const result = gradeEssay(p, fixture.model)
    assert.equal(result.score, 8, JSON.stringify(result.elements))
    assert.equal(result.grading_status, 'complete')
    assert.equal(result.reference_only, true)
  })
  test(`${p.id}: finite alternatives recognize their own element only`, () => {
    for (let i = 0; i < fixture.phrases.length; i++) for (const phrase of fixture.phrases[i]!) {
      const result = gradeEssay(p, phrase)
      assert.equal(result.elements[i]!.status, 'matched', phrase)
      if (phrase.length < fixture.model.length - 5) assert.notEqual(result.score, 8)
    }
  })
  test(`${p.id}: negation, hypothesis, refusal and attribution stay unmatched`, () => {
    for (let i = 0; i < fixture.phrases.length; i++) for (const phrase of fixture.phrases[i]!) {
      // Open-ended lead-ins (no closing punctuation) assert only their own clause; closed phrases are probed.
      if (!/[。、]$/u.test(phrase)) continue
      for (const suffix of ['ない', 'ず', 'なく', '未実施', 'という説は誤り', 'という文は正しくない', 'ことを拒んだ', '計画を断念した', 'わけではない', 'とは限らない']) {
        { const cut = /[。、]$/u.test(phrase) ? phrase.slice(0, -1) : phrase; const text = cut + suffix + '。'; assert.notEqual(gradeEssay(p, text).elements[i]!.status, 'matched', text) }
      }
      for (const prefix of ['仮に', 'もし', '誤答として']) assert.notEqual(gradeEssay(p, prefix + phrase).elements[i]!.status, 'matched', prefix + phrase)
    }
    for (const suffix of ['というのは誤りである。', 'という説は正しくない。']) {
      const result = gradeEssay(p, fixture.model.slice(0, 40) + suffix)
      assert.equal(result.confirmed_points, 0)
    }
  })
  test(`${p.id}: registered wrong relations never match, alone or beside a correct phrase`, () => {
    for (let i = 0; i < fixture.wrong.length; i++) for (const wrong of fixture.wrong[i]!) {
      assert.notEqual(gradeEssay(p, wrong).elements[i]!.status, 'matched', wrong)
      assert.notEqual(gradeEssay(p, fixture.phrases[i]![1] + '。' + wrong).elements[i]!.status, 'matched', wrong)
      assert.notEqual(gradeEssay(p, fixture.phrases[i]![1] + '、' + wrong).elements[i]!.status, 'matched', wrong)
    }
  })
  test(`${p.id}: unknown, empty, overlength and bare term lists do not reach full marks`, () => {
    for (const text of ['この時代については別の説明がある。', '', 'あ'.repeat(81)]) {
      const result = gradeEssay(p, text)
      assert.equal(result.confirmed_points, 0)
      assert.notEqual(result.score, 8)
    }
    assert.equal(gradeEssay(p, fixture.model + 'あ'.repeat(10)).grading_status, 'invalid')
    const terms = fixture.model.split(/[、。・]/u).map(part => part.slice(0, 4)).join('。')
    assert.equal(gradeEssay(p, terms).confirmed_points, 0)
  })
}

const zero = (id: string, answer: string) => {
  const result = gradeEssay(getEssayRuleProfile(id)!, answer)
  assert.equal(result.confirmed_points, 0, `${id}: ${answer} ${JSON.stringify(result.elements.filter(e => e.status === 'matched'))}`)
}

test('mock 11-15: swapped periods, actors and objects are not credited', () => {
  for (const [id, answer] of [
    ['mock-11-g01-q06', '17世紀は人口増加と銀の流入による物価上昇で生産が刺激された。'],
    ['mock-11-g01-q06', '16世紀は凶作や疫病で経済が低調になった。'],
    ['mock-11-g03-q02', 'アラム文字は楔形文字から派生した。'],
    ['mock-11-g03-q02', 'フェニキア文字はアラム人の海上交易を通じて広まった。'],
    ['mock-12-g01-q05', '第1回改正は都市部の労働者に選挙権を広げた。'],
    ['mock-12-g01-q05', '第2回改正は農村部の労働者に選挙権を広げた。'],
    ['mock-12-g01-q05', '第3回改正は都市部の労働者に選挙権を広げた。'],
    ['mock-12-g03-q05', 'イギリス人レセップスの会社が建設した。'],
    ['mock-12-g03-q05', 'グラッドストン内閣が買収した。'],
    ['mock-12-g03-q05', '財政難に陥ったイギリスが株式を売却した。'],
    ['mock-13-g01-q06', 'フランスは加盟していない。'],
    ['mock-13-g01-q06', '中国は加盟していない。'],
    ['mock-13-g01-q06', '核兵器禁止条約は米・ソ・英・仏・中以外の国が新たに核を保有することを禁じた。'],
    ['mock-13-g03-q07', '北部ではKKKなどによる迫害や差別が続いた。'],
    ['mock-13-g03-q07', '先住民に市民権と男性の選挙権が認められた。'],
    ['mock-14-g01-q02', '穀物法は輸入穀物を奨励した。'],
    ['mock-14-g01-q02', 'グラッドストン内閣が廃止した。'],
    ['mock-14-g01-q02', '自由貿易を求める産業資本家は穀物法を支持した。'],
    ['mock-14-g03-q06', 'オーストリアがシュレジエンを奪った。'],
    ['mock-14-g03-q06', 'オーストリアは宿敵イギリスと同盟した。'],
    ['mock-14-g03-q06', '七年戦争でシュレジエンを奪還した。'],
    ['mock-15-g01-q06', 'リンカン大統領が制定した。'],
    ['mock-15-g01-q06', '先住民にミシシッピ川以東への移住を強制した。'],
    ['mock-15-g03-q08', 'スルタン政府は受諾を拒否した。'],
    ['mock-15-g03-q08', 'アンカラ政府はセーヴル条約を受諾した。'],
    ['mock-15-g03-q08', 'ギリシア軍に敗れた。'],
    ['mock-15-g03-q08', 'セーヴル条約を結び、ローザンヌ条約を廃棄した。'],
  ] as const) zero(id, answer)
})

test('mock 11-15: negated or qualified forms of the precise models are held', () => {
  for (const [id, answer] of [
    ['mock-12-g01-q05', '第3回改正は農村部の労働者の大部分に選挙権を広げなかった。'],
    ['mock-12-g03-q05', 'イギリスのディズレーリ内閣が買収したわけではない。'],
    ['mock-13-g01-q06', 'インド・パキスタン・イスラエルは加盟していないわけではない。'],
    ['mock-13-g01-q06', 'インドは加盟していないとはいえない。'],
    ['mock-14-g01-q02', 'ピール内閣が廃止したのではなく維持した。'],
    ['mock-14-g03-q06', 'プロイセンがシュレジエンを奪ったという説は誤りである。'],
    ['mock-15-g01-q06', '先住民にミシシッピ川以西への移住を強制しなかった。'],
    ['mock-15-g03-q08', 'ムスタファ=ケマルのアンカラ政府は受諾を拒否しなかった。'],
    ['mock-15-g03-q08', 'ローザンヌ条約を結ぶことを拒んだ。'],
  ] as const) zero(id, answer)
})

test('mock 13 NPT: the allowed negation only covers non-membership', () => {
  const p = getEssayRuleProfile('mock-13-g01-q06')!
  assert.equal(gradeEssay(p, 'イスラエルは加盟していない。').elements[2]!.status, 'matched')
  assert.equal(gradeEssay(p, 'アメリカは加盟していない。').elements[2]!.status, 'contradicted')
  assert.notEqual(gradeEssay(p, 'フランスは加盟していない。').elements[2]!.status, 'matched')
  assert.notEqual(gradeEssay(p, 'インドやパキスタンは加盟していない。アメリカは加盟していない。').elements[2]!.status, 'matched')
})

// Counterexamples found by the independent review of the first draft (2026-12-09).
test('mock 11-15: a continuation that changes actor, object or outcome is not credited', () => {
  for (const [id, index, answer] of [
    ['mock-11-g01-q06', 0, '16世紀は人口増加が止まり停滞した。'],
    ['mock-11-g01-q06', 0, '16世紀は人口が増加したとは考えにくい。'],
    ['mock-11-g01-q06', 1, '16世紀は銀の流入による物価上昇で生産が刺激されたのは日本である。'],
    ['mock-11-g01-q06', 3, '18世紀は全般的な好況となったオランダを除き各国は衰退した。'],
    ['mock-11-g01-q06', 3, '18世紀は再び好況に転じたという通説は疑わしい。'],
    ['mock-11-g03-q02', 0, 'アラム文字はフェニキア文字から派生したギリシア文字をもとにつくられた。'],
    ['mock-11-g03-q02', 1, 'アラム文字はアラム人の内陸交易を通じて広まったエジプトの文字である。'],
    ['mock-11-g03-q02', 2, '西アジアではアラビア文字、東方ではソグド文字の母体となったのは楔形文字である。'],
    ['mock-12-g01-q05', 0, '第1回改正は腐敗選挙区を廃止しようとしたが失敗に終わった。'],
    ['mock-12-g01-q05', 1, 'フランスでは第1回改正で産業資本家が選挙権を得た。'],
    ['mock-12-g01-q05', 3, '第3回改正は農村部の労働者に選挙権を広げた第2回改正を修正したものである。'],
    ['mock-12-g03-q05', 0, 'フランス人レセップスが建設を進めたのはキール運河である。'],
    ['mock-12-g03-q05', 1, '大陸横断鉄道は1869年に完成した。'],
    ['mock-12-g03-q05', 2, '財政難に陥ったエジプトが株式を売却した相手はフランスであった。'],
    ['mock-12-g03-q05', 3, 'イギリスのディズレーリ内閣が買収したがすぐ議会の反対で無効となった。'],
    ['mock-13-g01-q06', 0, '米ソ英仏中以外の国が新たに核を保有することを禁じたのは国際連盟である。'],
    ['mock-13-g01-q06', 0, '米・ソ・英・仏・中以外の国が新たに核を保有することを禁じる案は否決された。'],
    ['mock-13-g01-q06', 2, 'インドは加盟していないとの俗説があるが実際は原加盟国である。'],
    ['mock-13-g01-q06', 2, 'インドは加盟していない時期を経て現在は加盟国である。'],
    ['mock-13-g03-q07', 0, '憲法修正で奴隷制が廃止されかけたが結局は存続した。'],
    ['mock-13-g03-q07', 1, '独立宣言で黒人に市民権が認められた。'],
    ['mock-13-g03-q07', 2, '多くは小作農として貧しい生活をおくった白人であり、黒人は豊かになった。'],
    ['mock-14-g01-q02', 1, '自由貿易を求める産業資本家は奴隷制の廃止を求めた。'],
    ['mock-14-g01-q02', 3, '航海法をピール内閣が廃止した。'],
    ['mock-14-g03-q06', 0, 'マリア=テレジアの継承に諸国が異議をとなえるどころか一致して歓迎した。'],
    ['mock-14-g03-q06', 1, 'プロイセンがシュレジエンを奪ったオーストリアに報復した。'],
    ['mock-14-g03-q06', 2, 'オーストリアはフランスと同盟したプロイセンと戦った。'],
    ['mock-14-g03-q06', 3, 'プロイセンは七年戦争でシュレジエンの奪還に失敗した。'],
    ['mock-14-g03-q06', 3, 'フランスは七年戦争で奪還をめざしたが、失敗した。'],
    ['mock-15-g01-q06', 0, 'ジャクソン大統領が制定しようとしたが議会に否決された。'],
    ['mock-15-g01-q06', 0, 'ジャクソンが制定したホームステッド法で先住民に土地が与えられた。'],
    ['mock-15-g01-q06', 3, '黒人を対象に、のちに保留地へ移住させる政策が一般化した。'],
    ['mock-15-g03-q08', 1, 'ムスタファ=ケマルはセーヴル条約を拒否したスルタンを支持した。'],
    ['mock-15-g03-q08', 2, 'ギリシア軍を破ったのはイギリス軍である。'],
    ['mock-15-g03-q08', 2, 'スルタン政府がギリシア軍を破った。'],
    ['mock-15-g03-q08', 3, 'ローザンヌ条約を結び、旧条約を廃棄したが、すぐに旧条約が復活した。'],
  ] as const) assert.notEqual(gradeEssay(getEssayRuleProfile(id)!, answer).elements[index]!.status, 'matched', `${id}: ${answer}`)
})

test('mock 11-15: correct wording that merely mentions a wrong relation is never marked contradicted', () => {
  for (const [id, answer] of [
    ['mock-15-g01-q06', 'ジャクソン大統領が制定し、先住民にミシシッピ川以西への移住を強制した。「涙の旅路」では死者は出たが強行され、のちに保留地へ移住させる政策が一般化した。'],
    ['mock-11-g01-q06', '18世紀は不況から回復し、再び好況に転じた。'],
    ['mock-11-g03-q02', '東方では漢字とは系統の異なるソグド文字の母体となった。'],
    ['mock-12-g01-q05', '第2回改正で産業資本家に続いて都市の労働者が選挙権を得た。'],
    ['mock-12-g01-q05', '第3回改正で都市の労働者に続き農村の労働者が選挙権を得た。'],
    ['mock-13-g03-q07', '多くは土地を分配されて自作農になることを望んだがかなわず小作農となった。'],
    ['mock-14-g01-q02', '産業資本家は穀物法の維持に反対し自由貿易を求めた。'],
    ['mock-14-g03-q06', 'オーストリアがシュレジエンを奪ったプロイセンに対抗し、フランスと結んだ。'],
    ['mock-14-g03-q06', '七年戦争でシュレジエンを奪還したいオーストリアはフランスと同盟した。'],
    ['mock-15-g03-q08', 'アンカラ政府はセーヴル条約を受諾したスルタン政府と対立した。'],
  ] as const) assert.equal(gradeEssay(getEssayRuleProfile(id)!, answer).elements.some(e => e.status === 'contradicted'), false, `${id}: ${answer}`)
})

test('mock 11-15: a natural variant of a model answer can still reach full marks', () => {
  const grade = gradeEssay(getEssayRuleProfile('mock-14-g03-q06')!, 'マリア=テレジアの継承に諸国が異議を唱え、プロイセンがシュレジエンを奪った。オーストリアはフランスと同盟した。オーストリアは奪還をめざした七年戦争にも敗北した。')
  assert.equal(grade.score, 8)
})

// Second independent review: a different actor, date or region placed in front of a registered phrase.
test('mock 11-15: a prefixed actor, date or region keeps the answer pending', () => {
  for (const [id, answer] of [
    ['mock-12-g01-q05', '1867年の第1回改正は腐敗選挙区を廃止して産業資本家などの中産階層に、第2回改正は都市部の労働者の多くに、第3回改正は農村部の労働者の大部分に選挙権を広げた。'],
    ['mock-11-g01-q06', '米の16世紀は人口が増加し、16世紀は銀の流入による物価上昇で生産が刺激された。17世紀は凶作と銀の流入減で停滞した。清の18世紀は全般的な好況となった。'],
    ['mock-11-g03-q02', 'フェニキア文字が、西アジアではアラビア文字、東方ではソグド文字の母体となった。'],
    ['mock-11-g03-q02', 'エジプト生まれのアラム文字はアラム人の内陸交易を通じて広まった。'],
    ['mock-12-g01-q05', '1832年の第2回改正で都市の労働者が選挙権を得た。'],
    ['mock-12-g03-q05', '自由党に属するイギリスのディズレーリ内閣が買収した。'],
    ['mock-13-g01-q06', 'IAEAは米ソ英仏中以外の国が新たに核を保有することを禁じた。'],
    ['mock-13-g01-q06', '国際連合にインドは加盟していない。'],
    ['mock-13-g03-q07', 'フランスでは憲法修正で奴隷制が廃止された。'],
    ['mock-13-g03-q07', '白人の多くはシェアクロッパーとして貧しかった。'],
    ['mock-14-g01-q02', '自由党のピール内閣が廃止した。'],
    ['mock-14-g01-q02', 'チャーティストの反穀物法同盟が廃止運動を展開した。'],
    ['mock-14-g03-q06', 'ウィーン会議でプロイセンがシュレジエンを奪った。'],
    ['mock-14-g03-q06', 'プロイセンとオーストリアは七年戦争で奪還をめざしたが、失敗した。'],
    ['mock-15-g01-q06', '南北戦争後にジャクソン大統領が制定した。'],
    ['mock-15-g01-q06', 'カナダ政府が先住民にミシシッピ川以西への移住を強制した。'],
    ['mock-15-g03-q08', 'スルタン政府はローザンヌ条約を結んでセーヴル条約を廃棄した。'],
    ['mock-15-g03-q08', 'ドイツと結んだセーヴル条約は領土の大幅な放棄などを定めた。'],
    ['mock-12-g01-q05', '1867年、第1回改正は腐敗選挙区を廃止して産業資本家などの中産階層に、第2回改正は都市部の労働者の多くに、第3回改正は農村部の労働者の大部分に選挙権を広げた。'],
    ['mock-11-g01-q06', '米国16世紀は人口が増加し、16世紀は銀の流入による物価上昇で生産が刺激された。17世紀は凶作と銀の流入減で停滞した。清朝18世紀は全般的な好況となった。'],
    ['mock-11-g01-q06', '16世紀は人口が増加した。これは作り話だ。'],
    ['mock-13-g01-q06', 'インドは加盟していない、は古い情報で今は加盟国だ。'],
  ] as const) zero(id, answer)
})
