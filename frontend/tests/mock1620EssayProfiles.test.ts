import test from 'node:test'
import assert from 'node:assert/strict'
import { MOCK_16_20_ESSAY_PROFILES } from '../server/data/mock-16-20-essay-profiles.ts'
import { getEssayRuleProfile } from '../server/data/essay-rule-profiles.ts'
import { countEssayCharacters, gradeEssay, validateEssayProfile } from '../server/services/essay-scoring.ts'
import { mock1620EssayCases } from './fixtures/mock1620EssayCases.ts'

test('mock 16-20: ten profiles, one per essay question', () => {
  assert.equal(MOCK_16_20_ESSAY_PROFILES.length, 10)
  assert.equal(mock1620EssayCases.length, 10)
  assert.equal(new Set(MOCK_16_20_ESSAY_PROFILES.map(p => p.id)).size, 10)
})

for (const fixture of mock1620EssayCases) {
  const p = MOCK_16_20_ESSAY_PROFILES.find(profile => profile.id === fixture.id)!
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
        const text = phrase.slice(0, -1) + suffix + '。'
        assert.notEqual(gradeEssay(p, text).elements[i]!.status, 'matched', text)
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

test('mock 16-20: swapped periods, actors and objects are not credited', () => {
  for (const [id, answer] of [
    ['mock-16-g01-q02', '漢の武帝を破って服属させた。'],
    ['mock-16-g01-q02', '武帝は挟撃をねらって張騫を匈奴に派遣した。'],
    ['mock-16-g01-q02', '高祖は挟撃をねらって張騫を大月氏に派遣した。'],
    ['mock-16-g01-q02', '匈奴は前1世紀に南北に分裂した。'],
    ['mock-16-g03-q03', '唐の太宗が始めた。'],
    ['mock-16-g03-q03', '隋の文帝が門閥貴族を優遇するために始めた。'],
    ['mock-16-g03-q03', '宋代には州試・省試・殿試の4段階制が確立した。'],
    ['mock-16-g03-q03', '唐代には州試・省試・殿試の3段階制が確立した。'],
    ['mock-16-g03-q03', '宰相が試験する殿試によって君主権が強化された。'],
    ['mock-17-g01-q07', '1954年に結成された。'],
    ['mock-17-g01-q07', '当初は経済協力を重視した。'],
    ['mock-17-g01-q07', '朝鮮戦争の終結後は経済協力に力点を移した。'],
    ['mock-17-g01-q07', '1990年代には中国が加盟した。'],
    ['mock-17-g03-q03', '726年にユスティニアヌスが発布した。'],
    ['mock-17-g03-q03', '726年にレオ3世が発布した。'],
    ['mock-17-g03-q03', '聖像崇拝を奨励した。'],
    ['mock-17-g03-q03', 'ユダヤ教の影響を受けた。'],
    ['mock-17-g03-q03', 'ローマ教会と和解した。'],
    ['mock-18-g01-q05', 'ラマルクが進化論を発表した。'],
    ['mock-18-g01-q05', 'ダーウィンが社会進化論をとなえた。'],
    ['mock-18-g01-q05', '獲得形質の遺伝によって進化したとした。'],
    ['mock-18-g01-q05', '社会主義を正当化した。'],
    ['mock-18-g03-q04', '上座部仏教は菩薩を信仰して大衆の救済を重視した。'],
    ['mock-18-g03-q04', '世親が理論化した。'],
    ['mock-18-g03-q04', '上座部仏教は中国・朝鮮・日本に伝わった。'],
    ['mock-18-g03-q04', '大乗仏教はセイロン島から東南アジアに伝わった。'],
    ['mock-19-g01-q02', 'レオポルド2世が開いた。'],
    ['mock-19-g01-q02', 'バルカン半島をめぐる対立を調停するためビスマルクが開いた。'],
    ['mock-19-g01-q02', 'ポルトガル国王の所有地としてコンゴ自由国の設立を認め、植民地化の原則を定めた。'],
    ['mock-19-g01-q02', 'アフリカ分割が停止した。'],
    ['mock-19-g03-q04', 'ブラントは東側諸国に対抗する方針を強めた。'],
    ['mock-19-g03-q04', '東ドイツとはオーデル=ナイセ線を国境と認めた。'],
    ['mock-19-g03-q04', 'ポーランドとは基本条約で関係を正常化した。'],
    ['mock-19-g03-q04', '1990年に国連への同時加盟を実現した。'],
    ['mock-20-g01-q02', '20世紀には新聞や雑誌が普及した。'],
    ['mock-20-g01-q02', '新聞や雑誌が衰退した。'],
    ['mock-20-g01-q02', 'コーヒーハウスやサロンは禁止された。'],
    ['mock-20-g01-q02', '世論は無視された。'],
    ['mock-20-g03-q05', 'ロシアを孤立させるため、1873年にオーストリア・イタリアと三帝同盟を結んだ。'],
    ['mock-20-g03-q05', '1882年にオーストリア・ロシアと三国同盟を結んだ。'],
    ['mock-20-g03-q05', '1887年にオーストリアと再保障条約を結んだ。'],
  ] as const) zero(id, answer)
})

test('mock 16-20: negated or qualified forms of the precise models are held', () => {
  for (const [id, answer] of [
    ['mock-16-g01-q02', '冒頓単于がモンゴル高原を統一しなかった。'],
    ['mock-16-g01-q02', '武帝は張騫を大月氏に派遣して同盟を求めたわけではない。'],
    ['mock-16-g01-q02', '匈奴は東西に分裂したとは言えない。'],
    ['mock-16-g03-q03', '隋の文帝が始めたのではない。'],
    ['mock-17-g01-q07', '1967年に結成されたが、当初は反共同盟的な性格をもたなかった。'],
    ['mock-17-g03-q03', 'ローマ教会との対立を深めたわけではない。'],
    ['mock-18-g01-q05', 'ダーウィンが進化論を発表したという説は誤りである。'],
    ['mock-18-g03-q04', '竜樹が理論化したのではない。'],
    ['mock-19-g01-q02', 'ビスマルクが開いたとは限らない。'],
    ['mock-19-g03-q04', '国連への同時加盟を実現しなかった。'],
    ['mock-20-g01-q02', '世論が形成されなかった。'],
    ['mock-20-g03-q05', '1887年にロシアと再保障条約を結ばなかった。'],
  ] as const) zero(id, answer)
})

test('mock 16-20: a prefixed actor, date or region keeps the answer pending', () => {
  for (const [id, answer] of [
    ['mock-16-g01-q02', '鮮卑の冒頓単于がモンゴル高原を統一した。'],
    ['mock-16-g01-q02', '突厥は東西に分裂した。'],
    ['mock-16-g01-q02', '後漢の武帝は挟撃をねらって張騫を大月氏に派遣した。'],
    ['mock-16-g03-q03', 'モンゴルでは州試・省試・殿試の3段階制が確立した。'],
    ['mock-17-g01-q07', 'SEATOは1967年に結成された。'],
    ['mock-17-g01-q07', 'ECは1967年に結成された。'],
    ['mock-17-g03-q03', 'カール大帝が726年に発布した。'],
    ['mock-18-g01-q05', 'マルクスは社会進化論をとなえた。'],
    ['mock-18-g03-q04', '密教は中国・朝鮮・日本に伝わった。'],
    ['mock-19-g01-q02', 'ウィーン会議でビスマルクが開いた。'],
    ['mock-19-g01-q02', '1878年にビスマルクが開いた。'],
    ['mock-19-g03-q04', 'アデナウアーは東側諸国に対抗する方針を改めた。'],
    ['mock-20-g01-q02', 'ラジオが普及し、世論が形成された。'],
    ['mock-20-g03-q05', 'ヴィルヘルム2世は1887年にロシアと再保障条約を結んだ。'],
  ] as const) zero(id, answer)
})

test('mock 16-20: correct wording that merely mentions a wrong relation is never marked contradicted', () => {
  for (const [id, answer] of [
    ['mock-16-g01-q02', '匈奴は前1世紀に東西に分裂し、後1世紀には南北に分裂した。'],
    ['mock-16-g03-q03', '隋の文帝が九品中正を廃止して始めた。'],
    ['mock-19-g03-q04', 'ポーランドとはオーデル=ナイセ線を国境と認め、東ドイツとは基本条約で関係を正常化した。'],
    ['mock-20-g03-q05', '1873年にオーストリア・ロシアと三帝同盟、1882年にオーストリア・イタリアと三国同盟、1887年にロシアと再保障条約を結んだ。'],
  ] as const) assert.equal(gradeEssay(getEssayRuleProfile(id)!, answer).elements.some(e => e.status === 'contradicted'), false, `${id}: ${answer}`)
})

test('mock 16-20: natural variants of the model answers can still reach full marks', () => {
  for (const [id, answer] of [
    ['mock-16-g01-q02', '冒頓単于のもとで匈奴は最盛期をむかえ、漢の高祖を破った。武帝は匈奴を挟撃するため張騫を大月氏に派遣した。匈奴は東西に分裂した。'],
    ['mock-16-g03-q03', '科挙は隋の文帝が家柄によらず人材を登用するために始めた。宋代に州試・省試・殿試の3段階制が確立し、皇帝が試験官となる殿試で君主権が強化された。'],
    ['mock-17-g01-q07', 'ASEANは1967年に結成され、当初は反共的な性格をもった。ベトナム戦争後は経済協力を重視するようになり、1990年代にはAFTAを組織した。'],
    ['mock-17-g03-q03', 'レオン3世が726年に発布し、聖像崇拝を禁止した。イスラームの影響を受けたもので、ローマ教会との対立を深めた。'],
    ['mock-18-g01-q05', 'ダーウィンが進化論をとなえ、生物は自然淘汰によって進化したと説いた。社会進化論は、人間社会も適者生存で進化するとし、帝国主義や植民地支配を正当化した。'],
    ['mock-18-g03-q04', '大乗仏教は衆生の救済を重視し、竜樹が理論化した。中国・朝鮮・日本に伝わった。上座部仏教はセイロン島から東南アジアに伝わった。'],
    ['mock-19-g01-q02', 'コンゴをめぐる列強の対立を調停するためビスマルクが開いた。コンゴ自由国の設立を認め、実効支配の原則を定めた。アフリカ分割が加速した。'],
    ['mock-19-g03-q04', 'ブラントは東側諸国との関係改善をはかり、ポーランドとはオーデル=ナイセ線を国境として承認した。東ドイツとは基本条約を結んだ。東西ドイツは国連に同時加盟した。'],
    ['mock-20-g01-q02', '18世紀には新聞・雑誌が普及した。これらはコーヒーハウスやカフェで読まれ、人々が政治について議論し、世論が形成された。'],
    ['mock-20-g03-q05', 'フランスの孤立をはかり、1873年に墺・露と三帝同盟を結び、82年に墺・伊と三国同盟を結び、87年にロシアと再保障条約を結んだ。'],
  ] as const) {
    const profile = getEssayRuleProfile(id)!
    assert.ok(countEssayCharacters(answer) <= profile.max_characters, `${id}: ${countEssayCharacters(answer)}`)
    const grade = gradeEssay(profile, answer)
    assert.equal(grade.score, 8, `${id}: ${JSON.stringify(grade.elements.filter(e => e.status !== 'matched'))}`)
  }
})

// Regression cases from the independent essay-rule review before registration (2026-12-10).
test('mock 16-20 review: a wrong relation beside a registered phrase does not keep that element', () => {
  for (const [id, element, answer] of [
    ['mock-17-g03-q03', 2, '726年にレオン3世が発布し、聖像の崇拝を禁じて破壊を命じた。偶像崇拝を認めるイスラームの影響を受けたもので、布教に聖像を用いたローマ教会との対立を深めた。'],
    ['mock-17-g03-q03', 2, '726年にレオン3世が発布し、聖像の崇拝を禁じた。偶像崇拝を奨励するイスラーム教の影響を受けた。ローマ教会との対立を深めた。'],
    ['mock-17-g03-q03', 3, '726年にレオン3世が発布し、聖像の崇拝を禁じた。偶像崇拝を禁じるイスラーム教の影響を受けた。聖像崇拝を禁止したローマ教会との対立を深めた。'],
    ['mock-17-g03-q03', 3, '726年にレオン3世が発布し、聖像の崇拝を禁じた。偶像崇拝を禁じるイスラーム教の影響を受けた。聖像の使用を禁じたローマ教会と対立した。'],
    ['mock-19-g01-q02', 2, 'コンゴ地域をめぐる対立を調停するためビスマルクが開いた。ベルギーの植民地としてコンゴ自由国の設立を認め、植民地化の原則を定めたため、列強の分割が進んだ。'],
    ['mock-19-g01-q02', 2, 'コンゴ地域をめぐる対立を調停するためビスマルクが開いた。フランスの所有地としてコンゴ自由国の設立を認め、植民地化の原則を定めたため、列強の分割が進んだ。'],
    ['mock-19-g01-q02', 2, 'コンゴ地域をめぐる対立を調停するためビスマルクが開いた。国際管理地域としてコンゴ自由国の設立を認め、植民地化の原則を定めたため、列強の分割が進んだ。'],
    ['mock-19-g01-q02', 3, 'コンゴ地域をめぐる対立を調停するためビスマルクが開いた。コンゴ自由国の設立を認め、植民地化の原則を定めた。その後アジアでは列強の分割が進んだ。'],
    ['mock-18-g01-q05', 2, 'ダーウィンは進化論を発表し、種は自然淘汰によって進化したとした。ダーウィンの社会進化論は、社会も適者生存で進化するとし、植民地支配を正当化した。'],
    ['mock-18-g01-q05', 2, 'ダーウィンが『種の起源』を著し、自然淘汰による進化論を発表した。マルサスの社会進化論は、社会も適者生存で進化するとし、帝国主義を正当化した。'],
    ['mock-18-g01-q05', 3, 'ダーウィンは進化論を発表し、種は自然淘汰によって進化したとした。社会進化論は、社会も適者生存で進化するとし、社会主義や植民地支配を正当化した。'],
    ['mock-19-g03-q04', 1, 'ブラントは東側諸国との関係改善をはかり、東ドイツとのあいだではオーデル=ナイセ線を国境と認め、東ドイツとは基本条約を結び、国連に同時加盟した。'],
    ['mock-19-g03-q04', 1, 'ブラントは東側諸国に対抗する方針を改め、オーストリアとはオーデル=ナイセ線を国境と認め、東ドイツとは基本条約で関係を正常化し、国連への同時加盟を実現した。'],
    ['mock-19-g03-q04', 3, 'ブラントは東側諸国に対抗する方針を改め、ポーランドとはオーデル=ナイセ線を国境と認め、東ドイツとは基本条約で関係を正常化し、1970年に国連への同時加盟を実現した。'],
    ['mock-18-g03-q04', 0, '上座仏教は菩薩を信仰して大衆の救済を重視し、竜樹が理論化して、中央アジアを経て中国・朝鮮・日本に伝わった。上座部仏教はセイロン島からビルマなどに広まった。'],
    ['mock-18-g03-q04', 2, '大乗仏教は菩薩を信仰して大衆の救済を重視し、竜樹が理論化して、東南アジアを経て中国・朝鮮・日本に伝わった。上座部仏教はセイロン島からビルマなどに広まった。'],
    ['mock-18-g03-q04', 2, '大乗仏教は菩薩を信仰して大衆の救済を重視し、竜樹が理論化して、セイロン島を経て中国・朝鮮・日本に伝わった。上座部仏教はセイロン島からビルマなどに広まった。'],
    ['mock-18-g03-q04', 2, '大乗仏教は菩薩を信仰して大衆の救済を重視し、竜樹が理論化して、海路で中国・朝鮮・日本に伝わった。上座部仏教はセイロン島からビルマなどに広まった。'],
    ['mock-18-g03-q04', 3, '大乗仏教は衆生の救済を重視し、竜樹が理論化した。中国・朝鮮・日本に伝わった。上座部仏教はビルマからセイロン島に伝わった。'],
    ['mock-16-g01-q02', 2, '冒頓単于がモンゴル高原を統一し、漢の高祖を破って服属させた。武帝は挟撃をねらって張騫を大月氏に派遣したが、同盟が結ばれた。匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', 2, '冒頓単于がモンゴル高原を統一し、漢の高祖を破って服属させた。武帝は挟撃をねらって張騫を大月氏に派遣したが、大月氏は同盟に応じた。匈奴は前1世紀に東西に分裂した。'],
    ['mock-16-g03-q03', 0, '科挙は魏の文帝が始めた。宋代には3段階制が確立し、皇帝みずから試験する殿試によって君主権を強化した。'],
    ['mock-16-g03-q03', 3, '隋の文帝が門閥偏重の打破をめざして始めた。宋代には3段階制が確立し、唐代には皇帝みずから試験する殿試によって君主権が強化された。'],
    ['mock-20-g01-q02', 3, '18世紀には新聞や雑誌が普及した。これらはコーヒーハウスやサロンで読まれ、政治をめぐる討論の対象となり、国王が世論を形成した。'],
  ] as const) {
    const grade = gradeEssay(getEssayRuleProfile(id)!, answer)
    assert.notEqual(grade.elements[element]!.status, 'matched', `${id}: ${answer}`)
    assert.notEqual(grade.score, 8, `${id}: ${answer}`)
  }
})

test('mock 16-20 review: a retraction of the whole answer or an outside period holds every element', () => {
  for (const [id, answer] of [
    ['mock-16-g01-q02', '冒頓単于がモンゴル高原を統一し、漢の高祖を破って服属させた。武帝は張騫を大月氏に派遣して同盟を求めた。匈奴は東西に分裂した。以上は史実と異なる。'],
    ['mock-16-g01-q02', '冒頓単于がモンゴル高原を統一し、漢の高祖を破って服属させた。武帝は張騫を大月氏に派遣して同盟を求めた。匈奴は東西に分裂した。以上はすべてウソだ。'],
    ['mock-16-g01-q02', '冒頓単于がモンゴル高原を統一し、漢の高祖を破って服属させた。武帝は張騫を大月氏に派遣して同盟を求めた。匈奴は東西に分裂した。以上は事実無根である。'],
    ['mock-18-g03-q04', '大乗仏教は衆生の救済を重視し、竜樹が理論化した。中国に伝わった。上座部仏教はセイロン島から東南アジアに伝わった。以上は史実と異なる。'],
    ['mock-19-g01-q02', 'コンゴをめぐる対立を調停するためビスマルクが開いた。コンゴ自由国の設立を認め、実効支配の原則を定めた。アフリカ分割が進んだ。以上は史実と異なる。'],
    ['mock-20-g01-q02', '17世紀には新聞や雑誌が普及した。これらはコーヒーハウスやサロンで読まれ、政治をめぐる討論の対象となり、世論が形成された。'],
    ['mock-20-g01-q02', '中世には新聞や雑誌などの出版業が発達した。これらはコーヒーハウスやサロンなどの集いの場で読まれて、政治などをめぐる討論の対象となり、世論が形成された。'],
  ] as const) zero(id, answer)
})

test('mock 16-20 review: correct wording that resembles a registered wrong relation still reaches full marks', () => {
  for (const [id, answer] of [
    ['mock-20-g03-q05', 'ロシアがフランスと提携するのを防ぐため、1873年に墺・露と三帝同盟、82年に墺・伊と三国同盟、87年にロシアと再保障条約を結んだ。'],
    ['mock-20-g03-q05', 'ロシアがフランスと同盟するのを防ぐため、1873年に墺・露と三帝同盟、82年に墺・伊と三国同盟、87年にロシアと再保障条約を結んだ。'],
    ['mock-20-g03-q05', 'ロシアとフランスの接近を防ぐため、1873年に墺・露と三帝同盟、82年に墺・伊と三国同盟、87年にロシアと再保障条約を結んだ。'],
    ['mock-20-g03-q05', 'フランスを孤立させるため、1873年に、オーストリア・ロシアと三帝同盟、82年にオーストリア・イタリアと三国同盟、87年にロシアと再保障条約を結んだ。'],
    ['mock-19-g03-q04', 'ブラントは東側諸国との関係を断つ方針を改め、ポーランドとはオーデル=ナイセ線を国境と認め、東ドイツとは基本条約で関係を正常化し、国連への同時加盟を実現した。'],
    ['mock-19-g03-q04', 'ブラントは東側諸国との対立を深める方針を改め、ポーランドとはオーデル=ナイセ線を国境と認め、東ドイツとは基本条約で関係を正常化し、国連への同時加盟を実現した。'],
    ['mock-17-g01-q07', '1967年に結成された。当初は経済協力よりも反共の性格が強かったが、ベトナム戦争後は経済協力を重視し、1990年代にはAFTAを組織した。'],
    ['mock-18-g03-q04', '大乗仏教は出家者以外の人々の救済も重視し、竜樹が理論化した。中国・朝鮮・日本に伝わった。上座部仏教はセイロン島から東南アジアに伝わった。'],
    ['mock-18-g01-q05', 'ダーウィンは、種は自然淘汰によって進化したとする進化論を発表し、天地創造説と対立した。社会進化論は、社会も適者生存で進化するとし、帝国主義を正当化した。'],
    ['mock-19-g01-q02', 'コンゴをめぐる対立を調停するためビスマルクが開いた。コンゴ自由国の設立を認め、実効支配の原則を定めた。列強が殺到し、20世紀初めにアフリカ分割が終わった。'],
    ['mock-17-g03-q03', '726年にレオン3世が発布し、聖像崇拝を禁止した。偶像崇拝を禁じるイスラームの影響を受けた。ローマ教会は反発し、フランク王国はローマ教会と同盟した。'],
    ['mock-16-g03-q03', '魏の文帝が始めた九品中正にかえ、隋の文帝が門閥偏重の打破をめざして始めた。宋代には3段階制が確立し、皇帝みずから試験する殿試で君主権を強化した。'],
    ['mock-16-g03-q03', '隋の文帝が門閥偏重の打破をめざして科挙を始めた。宋代には州試・省試・殿試の3段階制が確立し、皇帝みずから試験する殿試によって君主権を強化した。'],
    ['mock-20-g01-q02', '18世紀には新聞や雑誌が普及した。これらはサロンで読まれ、政治をめぐる討論の対象となった。こうして世論が形成された。'],
  ] as const) {
    const profile = getEssayRuleProfile(id)!
    assert.ok(countEssayCharacters(answer) <= profile.max_characters, `${id}: ${countEssayCharacters(answer)}`)
    const grade = gradeEssay(profile, answer)
    assert.equal(grade.score, 8, `${id}: ${JSON.stringify(grade.elements.filter(e => e.status !== 'matched'))}`)
  }
  for (const [id, answer] of [
    ['mock-16-g03-q03', '九品中正が門閥偏重を強めたため、隋の文帝が学科試験による科挙を始めた。宋代には3段階制が確立し、皇帝みずから試験する殿試によって君主権を強化した。'],
    ['mock-18-g01-q05', 'ダーウィンは進化論を発表し、天地創造説を覆した。社会進化論は、社会も適者生存で進化するとし、帝国主義を正当化した。'],
    ['mock-18-g03-q04', '大乗仏教は出家者に限らず衆生の救済を重視し、竜樹が理論化した。中国・朝鮮・日本に伝わった。上座部仏教はセイロン島から東南アジアに伝わった。'],
  ] as const) assert.equal(gradeEssay(getEssayRuleProfile(id)!, answer).elements.some(e => e.status === 'contradicted'), false, `${id}: ${answer}`)
})

// Regression cases from the second independent essay-rule review (2026-12-11).
const BRANDT = 'ブラントは東側諸国に対抗する方針を改め、ポーランドとはオーデル=ナイセ線を国境と認め、東ドイツとは基本条約を結び、'
const SALON = '18世紀には新聞や雑誌が普及した。これらはコーヒーハウスやサロンで読まれ、政治をめぐる討論の対象となり、'
const CONGO = 'コンゴ地域をめぐる対立を調停するためビスマルクが開いた。コンゴ自由国の設立を認め、植民地化の原則を定めた。'
const withinLimit = (id: string, answer: string) => {
  const profile = getEssayRuleProfile(id)!
  assert.ok(countEssayCharacters(answer) <= profile.max_characters, `${id}: ${countEssayCharacters(answer)} ${answer}`)
  return gradeEssay(profile, answer)
}

test('mock 16-20 review round 2: further wrong periods, actors, routes and dates are not credited', () => {
  for (const [id, element, answer] of [
    ['mock-16-g03-q03', 3, '隋の文帝が門閥偏重の打破をめざして始めた。宋代には州試・省試・殿試の3段階制が確立した。唐代は皇帝みずから試験する殿試によって君主権を強化した。'],
    ['mock-16-g03-q03', 3, '隋の文帝が門閥偏重の打破をめざして始めた。宋代には州試・省試・殿試の3段階制が確立した。唐は皇帝みずから試験する殿試によって君主権を強化した。'],
    ['mock-17-g01-q07', 1, '1967年に結成された。当初は経済協力を目的とした組織で、ベトナム戦争後は経済協力を重視し、1990年代にはAFTAを組織した。'],
    ['mock-17-g03-q03', 2, '726年にレオン3世が発布し、聖像の崇拝を禁じた。偶像崇拝を受け入れるイスラームの影響を受けた。ローマ教会との対立を深めた。'],
    ['mock-17-g03-q03', 2, '726年にレオン3世が発布し、聖像の崇拝を禁じた。偶像を崇めるイスラームの影響を受けた。ローマ教会との対立を深めた。'],
    ['mock-17-g03-q03', 3, '726年にレオン3世が発布し、聖像の崇拝を禁じた。偶像崇拝を禁じるイスラームの影響を受けた。聖像崇拝を非難したローマ教会との対立を深めた。'],
    ['mock-17-g03-q03', 3, '726年にレオン3世が発布し、聖像の崇拝を禁じた。偶像崇拝を禁じるイスラームの影響を受けた。聖像崇拝に反発したローマ教会と対立した。'],
    ['mock-18-g01-q05', 1, 'ダーウィンは天地創造説を唱えた。社会進化論は、社会も適者生存で進化するとし、帝国主義を正当化した。'],
    ['mock-18-g01-q05', 1, 'ダーウィンは、種は神の創造に基づいて進化したとする進化論を発表した。社会進化論は、社会も適者生存で進化するとし、帝国主義を正当化した。'],
    ['mock-18-g01-q05', 2, 'ダーウィンは、種は自然淘汰によって進化したとする進化論を発表した。ダーウィンの唱えた社会進化論は、社会も適者生存で進化するとし、帝国主義を正当化した。'],
    ['mock-18-g01-q05', 2, 'ダーウィンは、種は自然淘汰によって進化したとする進化論を発表した。彼の社会進化論は、社会も適者生存で進化するとし、帝国主義を正当化した。'],
    ['mock-18-g03-q04', 0, '小乗は菩薩を信仰して大衆の救済を重視し、竜樹が理論化して、中央アジアを経て中国・朝鮮・日本に伝わった。上座部仏教はセイロン島からビルマなどに広まった。'],
    ['mock-18-g03-q04', 2, '大乗仏教は衆生の救済を重視し、竜樹が理論化した。チベット経由で中国・朝鮮・日本に伝わった。上座部仏教はセイロン島から東南アジアに伝わった。'],
    ['mock-18-g03-q04', 2, '大乗仏教は衆生の救済を重視し、竜樹が理論化した。小乗仏教が中国・朝鮮・日本に伝わった。上座部仏教はセイロン島から東南アジアに伝わった。'],
    ['mock-19-g01-q02', 2, 'コンゴ地域をめぐる対立を調停するためビスマルクが開いた。ベルギーの植民地として新たにコンゴ自由国の設立を認め、植民地化の原則を定めた。列強の分割が進んだ。'],
    ['mock-19-g01-q02', 2, 'コンゴ地域をめぐる対立を調停するためビスマルクが開いた。レオポルド1世の所有地としてコンゴ自由国の設立を認め、植民地化の原則を定めたため、列強の分割が進んだ。'],
    ['mock-19-g01-q02', 2, 'コンゴ地域をめぐる対立を調停するためビスマルクが開いた。ベルギーの所有地としてコンゴ自由国の設立を認め、植民地化の原則を定めたため、列強の分割が進んだ。'],
    ['mock-19-g01-q02', 3, CONGO + 'その後、アジアに列強が殺到し、分割が進んだ。'],
    ['mock-19-g01-q02', 3, CONGO + 'その後ヨーロッパでは列強の分割が進んだ。'],
    ['mock-19-g01-q02', 3, CONGO + 'その後清では列強による分割が進んだ。'],
    ['mock-19-g03-q04', 3, BRANDT + '1980年代に国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, BRANDT + '60年代末に国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, BRANDT + '1972年12月に国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, BRANDT + '1970年秋に国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, BRANDT + '1970年代末に国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, BRANDT + '1972年に、東西ドイツは国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, BRANDT + '統一を果たし、国連に同時加盟した。'],
    ['mock-20-g01-q02', 0, '15世紀に新聞や雑誌が普及した。これらはコーヒーハウスやサロンで読まれ、政治をめぐる討論の対象となり、世論が形成された。'],
    ['mock-20-g01-q02', 1, '18世紀には新聞や雑誌が普及した。これらは宮殿やサロンで読まれ、政治をめぐる討論の対象となり、世論が形成された。'],
    ['mock-20-g01-q02', 3, SALON + '王権によって世論が形成された。'],
    ['mock-20-g01-q02', 3, SALON + '政府の宣伝によって世論が形成された。'],
    ['mock-20-g01-q02', 3, SALON + '国王が主導して世論が形成された。'],
    ['mock-20-g03-q05', 0, 'ビスマルクはフランスと同盟を結び、1873年に墺・露と三帝同盟、82年に墺・伊と三国同盟、87年にロシアと再保障条約を結んだ。'],
  ] as const) {
    const grade = withinLimit(id, answer)
    assert.notEqual(grade.elements[element]!.status, 'matched', `${id}: ${answer}`)
    assert.notEqual(grade.score, 8, `${id}: ${answer}`)
  }
})

test('mock 16-20 review round 2: correct wording is not marked wrong, and natural forms reach full marks', () => {
  for (const [id, answer] of [
    ['mock-16-g01-q02', '冒頓単于がモンゴル高原を統一し、漢の高祖を破って服属させた。武帝は挟撃をねらって張騫を大月氏に派遣したが、大月氏は同盟に応じず、匈奴は東西に分裂した。'],
    ['mock-17-g03-q03', '726年にレオン3世が発布し、聖像崇拝を禁止した。偶像崇拝を禁じるイスラームの影響を受けた。これに反対したローマ教会との対立を深めた。'],
    ['mock-18-g03-q04', '大乗仏教は衆生の救済を重視し、竜樹が理論化した。中国・朝鮮・日本に伝わった。上座部仏教はセイロン島からタイなどに伝わった。'],
    ['mock-18-g03-q04', '大乗仏教は衆生の救済を重視し、竜樹が理論化した。中国・朝鮮・日本に伝わった。上座部仏教はセイロン島と東南アジアに伝わった。'],
    ['mock-19-g01-q02', CONGO + 'その後アフリカでは列強の分割が進んだ。'],
    ['mock-19-g01-q02', CONGO + 'その後、アフリカでは列強の分割が加速した。'],
    ['mock-19-g03-q04', BRANDT + '1970年代に国連に同時加盟した。'],
    ['mock-19-g03-q04', BRANDT + '1970年代前半に国連に同時加盟した。'],
    ['mock-19-g03-q04', BRANDT + '1973年9月に国連に同時加盟した。'],
    ['mock-20-g01-q02', '15世紀に活版印刷術が広まったのち、18世紀には新聞や雑誌が普及した。これらはコーヒーハウスやサロンで読まれ、政治をめぐる討論の対象となり、世論が形成された。'],
  ] as const) {
    const grade = withinLimit(id, answer)
    assert.equal(grade.score, 8, `${id}: ${JSON.stringify(grade.elements.filter(e => e.status !== 'matched'))}`)
  }
  for (const [id, answer] of [
    ['mock-16-g03-q03', '家柄を重視して人材を登用するための九品中正にかえて、隋の文帝が科挙を始めた。宋代には3段階制が確立し、皇帝みずから試験する殿試によって君主権を強化した。'],
    ['mock-16-g03-q03', '科挙は門閥偏重を強めた九品中正にかわり、隋の文帝が始めた。宋代には3段階制が確立し、皇帝みずから試験する殿試によって君主権を強化した。'],
    ['mock-17-g01-q07', '1967年に結成された。当初は経済協力の面よりも反共の性格が強かったが、ベトナム戦争後は経済協力を重視し、1990年代にはAFTAを組織した。'],
    ['mock-17-g01-q07', '1967年に結成された。当初は経済協力に消極的で、反共的な性格が強かったが、ベトナム戦争後は経済協力を重視し、1990年代にはAFTAを組織した。'],
    ['mock-17-g03-q03', '726年にレオン3世が発布し、聖像崇拝を禁止した。偶像崇拝を禁じるイスラームの影響を受けた。これに反対したローマ教会はフランク王国に接近した。'],
    ['mock-17-g03-q03', '726年にレオン3世が発布し、聖像崇拝を禁止した。偶像崇拝を禁じるイスラームの影響を受けた。これを嫌ったローマ教会はフランク王国に接近した。'],
    ['mock-18-g01-q05', 'ダーウィンは進化論を発表し、天地創造を説くキリスト教会と対立した。社会進化論は、社会も適者生存で進化するとし、帝国主義を正当化した。'],
    ['mock-18-g01-q05', 'ダーウィンは進化論を発表し、神による創造を説くキリスト教と対立した。社会進化論は、社会も適者生存で進化するとし、帝国主義を正当化した。'],
    ['mock-18-g03-q04', '大乗仏教は菩薩を信仰し、竜樹が理論化して、中国・朝鮮・日本に伝わった。上座部仏教では他者の救済より自己の悟りが重視され、セイロン島から東南アジアに伝わった。'],
    ['mock-19-g03-q04', 'ブラントは東側諸国との関係を断った従来の方針を改め、ポーランドとはオーデル=ナイセ線を国境と認め、東ドイツとは基本条約を結び、国連に同時加盟した。'],
    ['mock-19-g03-q04', 'ブラントは東側諸国との国交を断絶した従来の方針を改め、ポーランドとはオーデル=ナイセ線を国境と認め、東ドイツとは基本条約を結び、国連に同時加盟した。'],
    ['mock-19-g03-q04', 'ブラントは東側諸国に対抗する方針を改め、ポーランドとはオーデル=ナイセ線を国境と認め、東ドイツとは基本条約を結び(72年)、国連に同時加盟した(73年)。'],
    ['mock-20-g03-q05', 'ロシアがフランスと同盟し、ドイツを挟撃するのを防ぐため、1873年に墺・露と三帝同盟、82年に墺・伊と三国同盟、87年にロシアと再保障条約を結んだ。'],
    ['mock-20-g03-q05', 'ロシアがフランスと同盟を結び、ドイツを挟撃するのを防ぐため、1873年に墺・露と三帝同盟、82年に墺・伊と三国同盟、87年にロシアと再保障条約を結んだ。'],
  ] as const) assert.equal(withinLimit(id, answer).elements.some(e => e.status === 'contradicted'), false, `${id}: ${answer}`)
})

// Regression cases from the third independent essay-rule review (2026-12-11).
const HAN = '冒頓単于がモンゴル高原を統一し、漢の高祖を破って服属させた。武帝は挟撃をねらって張騫を大月氏に派遣した。'
const LEO = '726年にレオン3世が発布し、聖像の崇拝を禁じた。'
const DARWIN = 'ダーウィンは、種は自然淘汰によって進化したとする進化論を発表した。'
const MAHAYANA = '大乗仏教は衆生の救済を重視し、竜樹が理論化した。'
const OSTPOLITIK = '東側諸国との和解をはかり、ポーランドとはオーデル=ナイセ線を国境と認め、東ドイツと基本条約を結び、'
const ALLIANCES = '1873年に墺・露と三帝同盟、82年に墺・伊と三国同盟、87年にロシアと再保障条約を結んだ。'
const SOCIAL = '社会進化論は、社会も適者生存で進化するとし、帝国主義を正当化した。'

test('mock 16-20 review round 3: further wrong alliances, attributions, routes, dates and actors are not credited', () => {
  for (const [id, element, answer] of [
    ['mock-16-g01-q02', 2, HAN + '大月氏は同盟を承諾し、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', 2, HAN + '同盟は成立し、匈奴は前1世紀に東西に分裂した。'],
    ['mock-16-g01-q02', 2, HAN + '両国は同盟を結び、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', 2, HAN + '大月氏はこれに応じて匈奴を挟撃し、匈奴は東西に分裂した。'],
    ['mock-17-g03-q03', 2, LEO + '偶像崇拝を強制するイスラームの影響を受けた。ローマ教会との対立を深めた。'],
    ['mock-17-g03-q03', 2, LEO + '偶像を作るイスラームの影響を受けた。ローマ教会との対立を深めた。'],
    ['mock-17-g03-q03', 2, LEO + '偶像崇拝を守るイスラームの影響を受けた。ローマ教会との対立を深めた。'],
    ['mock-18-g01-q05', 1, 'ダーウィンは、種は神の創造によって進化したとする進化論を発表した。' + SOCIAL],
    ['mock-18-g01-q05', 1, 'ダーウィンは天地創造説に基づいて進化論を発表した。' + SOCIAL],
    ['mock-18-g01-q05', 2, DARWIN + 'ダーウィンが体系化した' + SOCIAL],
    ['mock-18-g01-q05', 2, DARWIN + 'ダーウィンが発表した' + SOCIAL],
    ['mock-18-g01-q05', 2, DARWIN + 'ダーウィンらの' + SOCIAL],
    ['mock-18-g03-q04', 2, MAHAYANA + '海の道を通って中国・朝鮮・日本に伝わった。上座部仏教はセイロン島から東南アジアに伝わった。'],
    ['mock-18-g03-q04', 2, MAHAYANA + '南海経由で中国・朝鮮・日本に伝わった。上座部仏教はセイロン島から東南アジアに伝わった。'],
    ['mock-18-g03-q04', 2, MAHAYANA + 'インド洋を通って中国・朝鮮・日本に伝わった。上座部仏教はセイロン島から東南アジアに伝わった。'],
    ['mock-19-g01-q02', 2, 'コンゴ地域をめぐる対立を調停するためビスマルクが開いた。ベルギー国家の所有地としてコンゴ自由国の設立を認め、植民地化の原則を定めた。列強の分割が進んだ。'],
    ['mock-19-g01-q02', 2, 'コンゴ地域をめぐる対立を調停するためビスマルクが開いた。ベルギーの領地としてコンゴ自由国の設立を認め、植民地化の原則を定めた。列強の分割が進んだ。'],
    ['mock-19-g01-q02', 2, 'コンゴ地域をめぐる対立を調停するためビスマルクが開いた。ベルギー政府領としてコンゴ自由国の設立を認め、植民地化の原則を定めた。列強の分割が進んだ。'],
    ['mock-19-g01-q02', 3, CONGO + 'その後アジアでは列強の植民地化が進んだ。'],
    ['mock-19-g01-q02', 3, CONGO + 'その後アジアではヨーロッパ列強の分割が進んだ。'],
    ['mock-19-g01-q02', 3, CONGO + 'その後太平洋地域では列強の分割が進んだ。'],
    ['mock-19-g01-q02', 3, CONGO + 'その後アメリカ大陸では列強の分割が進んだ。'],
    ['mock-19-g01-q02', 3, CONGO + 'その後、清朝では列強の分割が進んだ。'],
    ['mock-19-g03-q04', 3, OSTPOLITIK + '1945年に国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, OSTPOLITIK + '1996年に国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, OSTPOLITIK + '1972年中に国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, OSTPOLITIK + '1972年までに国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, OSTPOLITIK + '1971年のうちに国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, OSTPOLITIK + '1972年12月21日に国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, OSTPOLITIK + '1972年に、二つのドイツは国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, OSTPOLITIK + '冷戦終結後に国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, OSTPOLITIK + '20世紀前半に国連に同時加盟した。'],
    ['mock-19-g03-q04', 3, OSTPOLITIK + '基本条約と同時に国連に同時加盟した。'],
    ['mock-20-g01-q02', 3, SALON + '国家権力によって世論が形成された。'],
    ['mock-20-g01-q02', 3, SALON + '国王の命令によって世論が形成された。'],
    ['mock-20-g01-q02', 3, SALON + '皇帝によって世論が形成された。'],
    ['mock-20-g01-q02', 3, SALON + '王権の働きかけによって世論が形成された。'],
    ['mock-20-g01-q02', 3, SALON + '政府主導によって世論が形成された。'],
    ['mock-20-g03-q05', 0, 'フランスを孤立させるため、1873年に墺・露と三帝同盟、82年に墺・伊と三国同盟、87年にロシアと再保障条約を結び、フランスとも同盟した。'],
  ] as const) {
    const grade = withinLimit(id, answer)
    assert.notEqual(grade.elements[element]!.status, 'matched', `${id}: ${answer}`)
    assert.notEqual(grade.score, 8, `${id}: ${answer}`)
  }
})

test('mock 16-20 review round 3: correct wording is not marked wrong, and both orders of the southern route reach full marks', () => {
  for (const [id, answer] of [
    ['mock-17-g01-q07', '1967年に結成された。当初は経済協力を重視するよりも反共の性格が強かったが、ベトナム戦争後は経済協力を重視し、1990年代にはAFTAを組織した。'],
    ['mock-17-g01-q07', '1967年に結成された。当初は経済協力を掲げつつも、反共的な性格が強かったが、ベトナム戦争後は経済協力を重視し、1990年代にはAFTAを組織した。'],
    ['mock-17-g01-q07', '1967年に結成された。当初は経済協力を掲げたが、反共的な性格が強く、ベトナム戦争後は経済協力を重視し、1990年代にはAFTAを組織した。'],
    ['mock-18-g01-q05', 'ダーウィンは進化論を発表し、天地創造説にもとづいて種の不変を説く教会と対立した。' + SOCIAL],
    ['mock-18-g01-q05', 'ダーウィンは進化論を発表し、天地創造を説き、種の不変を主張する教会と対立した。' + SOCIAL],
    ['mock-18-g01-q05', 'ダーウィンは進化論を発表し、神の創造を説き、生物の種は不変とする教会と対立した。' + SOCIAL],
    ['mock-18-g01-q05', 'ダーウィンは進化論を発表した。ダーウィンの唱えた説から社会進化論が生まれ、社会も適者生存で進化するとし、帝国主義を正当化した。'],
    ['mock-18-g01-q05', DARWIN + 'ダーウィンが説いた理論から社会進化論が生まれ、帝国主義を正当化した。'],
    ['mock-19-g01-q02', CONGO + 'その後アフリカ分割が進み、アジアでも分割が進んだ。'],
    ['mock-19-g01-q02', CONGO + 'ヨーロッパではアフリカ分割をめぐる対立が深まった。'],
    ['mock-19-g03-q04', OSTPOLITIK + '国連に同時加盟して、のちの統一を実現する素地をつくった。'],
    ['mock-19-g03-q04', OSTPOLITIK + '国連への同時加盟を実現し、将来の統一を達成する土台を築いた。'],
    ['mock-19-g03-q04', OSTPOLITIK + 'のちに統一を果たした両国は国連に同時加盟した。'],
    ['mock-20-g01-q02', SALON + '政府は世論の形成を警戒し、検閲を強めた。'],
    ['mock-20-g03-q05', 'ロシアがフランスと同盟した場合の挟撃を防ぐため、' + ALLIANCES],
    ['mock-20-g03-q05', 'フランスと同盟したロシアに挟撃されるのを防ぐため、' + ALLIANCES],
    ['mock-20-g03-q05', 'ロシアがフランスと提携した場合の二正面戦争を防ぐため、' + ALLIANCES],
    ['mock-20-g03-q05', 'フランスを孤立させ、ロシアがフランスと同盟した場合の挟撃を防ぐため、' + ALLIANCES],
    ['mock-20-g03-q05', 'ロシアがフランスと同盟することを警戒し、' + ALLIANCES],
  ] as const) assert.equal(withinLimit(id, answer).elements.some(e => e.status === 'contradicted'), false, `${id}: ${answer}`)
  for (const answer of [
    MAHAYANA + '中国・朝鮮・日本に伝わった。上座部仏教は東南アジアとセイロン島に伝わった。',
    MAHAYANA + '中国・朝鮮・日本に伝わった。上座部仏教はセイロン島やビルマに伝わった。',
  ]) assert.equal(withinLimit('mock-18-g03-q04', answer).score, 8, answer)
})

// Regression cases from the fourth independent essay-rule review (2026-12-11).
const HAN_HEAD = '冒頓単于がモンゴル高原を統一し、漢の高祖を破って服属させた。'
const ISOLATE = 'フランスを孤立させるため、' + ALLIANCES

test('mock 16-20 review round 4: asserted joint attacks, other regions and French partners are not credited', () => {
  for (const [id, element, answer] of [
    ['mock-16-g01-q02', 2, HAN + '大月氏と同盟して匈奴を挟撃し、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', 2, HAN + '大月氏と同盟を結んで匈奴を挟撃し、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', 2, HAN + '大月氏と結んで匈奴を挟撃し、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', 2, HAN + '大月氏の協力を得て匈奴を挟撃し、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', 2, HAN + '大月氏の協力を得て匈奴を挟撃した。'],
    ['mock-16-g01-q02', 2, HAN + '大月氏はこの提案に応じ、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', 2, HAN + '大月氏は提案を受け入れ、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', 2, HAN + '大月氏は申し出に応じ、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', 2, HAN + '大月氏が同意し、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', 2, HAN + '大月氏の同意を得て、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', 2, HAN + '大月氏と同盟した。匈奴を挟撃し、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', 2, HAN + '大月氏と同盟した。匈奴は東西に分裂した。'],
    ['mock-19-g01-q02', 3, CONGO + 'その後ペルシアにおいて分割が進んだ。'],
    ['mock-19-g01-q02', 3, CONGO + 'その後アジアで列強の分割が進んだ。'],
    ['mock-19-g01-q02', 3, CONGO + 'その後アジアにおいては列強の分割が進んだ。'],
    ['mock-19-g01-q02', 3, CONGO + 'その後中国において欧米列強の進出が進んだ。'],
    ['mock-20-g01-q02', 3, SALON + '政府系の新聞によって世論が形成された。'],
    ['mock-20-g01-q02', 3, SALON + '国王の命令による世論の形成が進んだ。'],
    ['mock-20-g03-q05', 0, ISOLATE + 'フランスとも協商を結んだ。'],
    ['mock-20-g03-q05', 0, ISOLATE + 'フランスとも手を組んだ。'],
    ['mock-20-g03-q05', 0, ISOLATE + 'フランスとの同盟も結んだ。'],
  ] as const) {
    const grade = withinLimit(id, answer)
    assert.notEqual(grade.elements[element]!.status, 'matched', `${id}: ${answer}`)
    assert.notEqual(grade.score, 8, `${id}: ${answer}`)
  }
})

test('mock 16-20 review round 4: criticism of the monarchy reaches full marks, and plans or other continents are not marked wrong', () => {
  for (const answer of [
    SALON + '絶対王政への批判によって世論が形成された。',
    SALON + '王政批判によって世論が形成された。',
    SALON + '王権への批判によって世論が形成された。',
    SALON + '政府への批判によって世論が形成された。',
    SALON + '国王への批判によって世論が形成された。',
    SALON + '権力批判によって世論が形成された。',
    SALON + '宮廷外の市民によって世論が形成された。',
  ]) {
    const grade = withinLimit('mock-20-g01-q02', answer)
    assert.equal(grade.score, 8, `${answer}: ${JSON.stringify(grade.elements.filter(e => e.status !== 'matched'))}`)
  }
  for (const [id, answer] of [
    ['mock-20-g01-q02', SALON + '絶対王政への批判によって世論の形成が進んだ。'],
    ['mock-20-g01-q02', SALON + '王政批判によって世論の形成が進んだ。'],
    ['mock-19-g01-q02', CONGO + 'アフリカ分割が加速し、アジアでも列強の進出が進んだ。'],
    ['mock-19-g01-q02', CONGO + 'アフリカ分割が進み、中国でも列強の進出が強まった。'],
    ['mock-19-g01-q02', CONGO + 'アフリカ分割が進み、アジアにおいても分割が進んだ。'],
    ['mock-19-g01-q02', CONGO + '分割が進み、アジアにおいても列強の進出が進んだ。'],
    ['mock-16-g01-q02', HAN + '大月氏は申し出に応じず、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', HAN + '大月氏はこの提案に応じなかった。匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', HAN_HEAD + '武帝は大月氏と結んで匈奴を挟撃しようと張騫を派遣した。匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', HAN_HEAD + '武帝は大月氏と結んで匈奴を挟撃し、打倒しようとした。匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', HAN_HEAD + '武帝は張騫を大月氏に派遣し、大月氏がこれに応じて挟撃することを期待した。'],
    ['mock-16-g01-q02', HAN_HEAD + '武帝は大月氏と同盟しようとしたが、大月氏は応じなかった。匈奴は東西に分裂した。'],
    ['mock-18-g01-q05', 'ダーウィンは進化論を発表し、神の創造によって進化論を退ける教会と対立した。' + SOCIAL],
  ] as const) assert.equal(withinLimit(id, answer).elements.some(e => e.status === 'contradicted'), false, `${id}: ${answer}`)
})

// Regression cases from the fifth independent essay-rule review (2026-12-11).
test('mock 16-20 review round 5: acceptance without an object and asserted victories are not credited', () => {
  for (const answer of [
    HAN + '大月氏は応じ、匈奴は東西に分裂した。',
    HAN + '大月氏は快諾し、匈奴は東西に分裂した。',
    HAN + '大月氏は応じた。匈奴を挟撃し、匈奴は東西に分裂した。',
    HAN + '大月氏と結んだ。匈奴を挟撃し、匈奴は東西に分裂した。',
    HAN + '同盟は成り、匈奴は東西に分裂した。',
    HAN + '大月氏と匈奴を挟撃し、勝利した。匈奴は東西に分裂した。',
  ]) {
    const grade = withinLimit('mock-16-g01-q02', answer)
    assert.notEqual(grade.elements[2]!.status, 'matched', answer)
    assert.notEqual(grade.score, 8, answer)
  }
})

test('mock 16-20 review round 5: hopes, refusals and criticism of the monarchy are not marked wrong', () => {
  for (const [id, answer] of [
    ['mock-16-g01-q02', HAN_HEAD + '武帝は大月氏がこの提案に応じ、匈奴を挟撃することを期待した。匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', HAN_HEAD + '武帝は大月氏が同意し、ともに匈奴を挟撃することを望んだ。匈奴は東西に分裂した。'],
    ['mock-18-g01-q05', 'ダーウィンは進化論を発表し、神の創造によって進化さえ否定する教会と対立した。' + SOCIAL],
    ['mock-20-g01-q02', SALON + '絶対王政の批判によって世論の形成が進んだ。'],
    ['mock-20-g01-q02', SALON + '王権の批判による世論の形成が進んだ。'],
    ['mock-20-g01-q02', SALON + '貴族のサロンによって世論の形成が進んだ。'],
  ] as const) assert.equal(withinLimit(id, answer).elements.some(e => e.status === 'contradicted'), false, `${id}: ${answer}`)
  for (const [id, answer] of [
    ['mock-16-g01-q02', HAN + '大月氏は応じず、匈奴は東西に分裂した。'],
    ['mock-16-g01-q02', HAN + '同盟は成らず、匈奴は東西に分裂した。'],
    ['mock-20-g01-q02', SALON + '世論の形成が進んだ。'],
    ['mock-20-g01-q02', SALON + '人々の議論によって世論の形成が進んだ。'],
  ] as const) {
    const grade = withinLimit(id, answer)
    assert.equal(grade.score, 8, `${id}: ${answer}: ${JSON.stringify(grade.elements.filter(e => e.status !== 'matched'))}`)
  }
})

test('mock 16-20: element labels written as plain sentences, without the bracketed notes, are recognized', () => {
  for (const profile of MOCK_16_20_ESSAY_PROFILES) profile.elements.forEach((element, i) => {
    // 「劣った」とされた… is held by design (the hearsay form とされ); the compound label of 19-1-2 is covered by its parts.
    if (/[「」]|こと、/u.test(element.label)) return
    const sentence = element.label.replace(/（[^）]*）/gu, '').replace(/こと$/u, '') + '。'
    assert.equal(gradeEssay(profile, sentence).elements[i]!.status, 'matched', `${profile.id}: ${sentence}`)
  })
})
