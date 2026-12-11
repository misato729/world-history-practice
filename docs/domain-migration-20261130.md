# 世界史ラボの独自ドメイン移行（2026-11-30）

新URLは `https://world-history.misato-lab.com/`。明示依頼により既存世界史ラボ専用のDNS・Netlify・Fly・GASだけを変更した。開始HEAD cf8f9f0、作業ツリーはクリーン。AGENTS.md・運用記録・workflowを確認。問題・採点・利用者・履歴・決済データへの書込、実メール・実課金・パスワード変更なし。

## 本番反映

- ムームーDNSに `world-history CNAME world-history-practice.netlify.app` を追加（本人が保存確定）。他の既存2CNAMEと設定1は保持。ネームサーバーは変更しない。
- Netlify既存専用サイト `770ebe7e-9cdd-4afe-b664-b5cb2e2994ad` に新ドメインをPrimary domainとして登録。公開DNS 1.1.1.1/8.8.8.8の回答を確認。証明書issued（作成06:41:05Z、期限2027-02-28）、06:44Zに公開DNSの配信IPを使った証明書検証ありHTTPS200を確認した。その後にGAS/FlyのURLを切り替えた。証明書発行前は旧戻り先を維持。
- GAS「世界史ラボ 再設定メール」のScript Propertiesは `FRONTEND_URL` だけを変更し保存。コード・デプロイ・共有鍵・送信状態は変更しない。全6プロパティの件数と対象外のDOM指紋（FNV-1a32+DJB2-32）を保存前後で照合し一致。実メールは送らない。
- Fly既存2VMのFRONTEND_URL SecretとenvのFRONTEND_URL/CORS_ORIGINSを新URLへ同期。既存machine-configを基にURL2値のみ更新、release command・migration・新イメージのビルドなし。両VMでSSHから実効URL2値が新URLと一致することを値を出さず確認。
- 両VMの既存image digest `sha256:c1798abe442679214ed893da35236500ec664141bb77c6342989fe57566f6d40`、URL2値以外のconfig（services/guest/restart/metadata/region等）、注入ファイル0件、対象外Secretの件数・digest一致。自動停止/起動設定を保持。
- 追跡済みソースのgit archiveに今回の `_redirects` を追加し、既存と同じAPI先を使い、当初はdashboardのssr:false/serverDir設定でnetlify-static生成。初回配信の生成条件差は末尾の修正記録を参照。原資料・秘密設定をビルド入力へ含めない。下書き生成後、HTTPS/Fly/GAS確認を経て本番へ公開。Netlify deploy `6b0d1aafb1303d69874144f4`、ready/published（06:48:13Z）。下書きの匿名401は既存Netlify保護であり、保護を無効化していない。
- Netlifyのbuild commandは下記の修正後コマンドへ変更。これと更新日時を除くbuild_settings/processing_settings/plugins/Identity/alias/DNS zone/functions region/非Git配信保護/password/traffic rule設定は事前控えとdeepEqual、集約SHA-256前後一致。独立した環境変数APIによる全Netlify変数の前後指紋は取得していない。Netlify環境変数の更新は行っていない。

## 検証と残る範囲

- 旧HTTPSホストの301はAPI/SPAより先に強制適用。ルート、下層、クエリ、実在する `/_nuxt/` asset、APIパスの新URLへの301を確認。HTTP旧URLは既存のNetlify HTTPS強制により旧HTTPSを経由し、新URLへ301する。途中で旧ページは表示しない。
- Chromeで旧 `/reset-password?from=legacy#domain-check` から新URLの同path/query/fragmentへの遷移を確認。ただし最終画面は以下のDNS制約で表示未確認。
- 新URLの主要静的画面・SPAパス・API health/updates、匿名me/admin/復習APIの401、許可OriginのCORSと他Origin不許可、正規化後reset-passwordのno-store/no-referrer/noindexをGET/HEAD/OPTIONSだけで検証。接続元DNSキャッシュのためcurlは公開DNSのIPを `--resolve` で指定し、TLS検証を有効にした。
- 接続元ルーターDNSは新レコード作成前のNXDOMAINをキャッシュ。06:49:30Z時点の残TTLは2170秒（JST16:25:40頃まで）。通常の名前解決とChrome/IABはその影響を受けている。公開DNSの成功を、接続元からの通常接続成功やPC/SP実操作成功へ置き換えない。
- **その後確認完了：07:26Z以降、通常Chromeで新URLに接続し、PC・スマートフォンの主要画面/メニュー/ログイン・再設定導線の実操作と最終UI独立レビューが成功。** DNS反映の再保存、他サービスや端末のDNS設定変更は不要。新ドメインはhost-only認証Cookieを引き継がないので再ログインが必要。
- smoke7件、GAS/relay合成8件、check-template、資料の全Git履歴保護検査、diff check成功。実Checkoutは呼ばない。Checkoutの成功/取消/規約等は実装上FRONTEND_URLから生成されることを確認。GAS送信元originも同URLの厳密比較であることを確認。
- 本番Checkout POSTを含む検証案は自動承認レビューが決済状態を作るリスクとして実行前に拒否した。実行せず、GET/HEAD/OPTIONSのみへ縮小。実課金・実メール・実パスワード変更は検証対象外。
- 独立担当domain_reviewが差分・smoke・転送順序・Fly/GAS更新手順を確認し事前PASS。本番の安全証跡・HTTP25件・対象外保持・7adf88fの送信範囲も独立照合PASS。修正後のnetlify.toml・200.html fallbackも事前独立レビューPASS。この時点ではPC/SP未達を合格に数えず、末尾の実操作完了後に最終判定した。

詳細控え・安全な指紋・HTTP結果はGit除外の `local-only/domain-migration-20261130/`。秘密値・原資料は公開記録へ含めない。既存の `.context.lock`（11月3日作成）を削除せず、分離worktreeで今回のcheckpointを生成してstate競合確認後に同期する。

## 今回の変更ファイル

- `frontend/public/_redirects`：旧HTTP/HTTPSホスト限定の強制301、API200転送、Nuxtの200.htmlへのSPA fallback。
- `netlify.toml`：既存base/publish/API先を維持し、SSR初期HTMLを生成する静的ビルドコマンドを正本化。
- `frontend/fly.toml`：CORS_ORIGINS/FRONTEND_URLの2値だけを変更。
- `scripts/smoke.mjs`：画面監視先を新URLへ変更。APIの監視先は維持。
- `scripts/smoke.test.mjs`：新画面URLへの監視を検査。
- `docs/architecture.md`：公開URLを更新。
- `docs/domain-migration-20261130.md`：本記録。
- `docs/workflow/contexts/service.md`：現在地と本記録への参照。
- `docs/workflow/state.json`：受入条件と進行中の状態。
- `docs/workflow/handoffs/2026-11-30T06-47-52-600Z-r329.json`：今回の引き継ぎ。以後の送信・確認記録は追記する。

## GitとCI

`7adf88f0772da51022860078308f7f26a3983c8b` をmainへ通常push、資料保護hook成功、remoteとの差分0/0。[必須CI46369823461](https://github.com/misato729/world-history-practice/actions/runs/46369823461)はharness/verifyとも成功。

修正コミット `c9ef969b32195be30c087010f643c5f9e49e8b65` もmainへpush、[必須CI46370989398](https://github.com/misato729/world-history-practice/actions/runs/46370989398)はharness/verifyとも成功。本番配信後の送信には `[skip netlify]` を付けて不要な再配信を避け、必須CIを省略しない。記録だけの最終追送もCIを確認する。

## 初期HTMLの検査失敗と修正

初回配信6b0d1aafb1303d69874144f4では、dashboardの旧build commandにあるssr:falseを採用した結果、初期HTMLがSPA shellとなった。元の実配信トップはSSR HTMLであり、生成条件の選択が実配信と異なっていた。[追加smoke46369940289](https://github.com/misato729/world-history-practice/actions/runs/46369940289)はAPI/DB成功・画面失敗。監視条件を緩めず、既存のSSR静的HTMLを維持する条件へ修正した。

- 新設netlify.tomlではbase=frontend/publish=dist/API先を維持し、serverDirのbuild時注入だけを残して全体ssr:falseを除去。netlify-staticを明示。dashboardのcommandも同値へ合わせ、対象外build設定を比較して一致。Gitと本番コマンド一致を確認。
- 依存symlinkを共有した隔離生成はNuxt cacheパスの不整合で失敗。依存も物理的に分離して再生成すると成功。通常ソース・Nuxt configは変更していない。
- SSRトップを動的画面へ渡さないようSPA fallbackを /200.html に変更。旧ホスト301・API転送の順序は維持。
- 最終deploy `6b0d1f593a71c65b79544b54`、ready/published（07:01:51Z）。生成元distのトップHTML60406bytes、SHA-256 `a0de51ae5be8c7e56ea4de84a19de8835de0b4c0197e1eae3a0087c80344ebbd`。サイト名・模擬試験の初期HTMLを確認、転送ファイルはソースとbyte一致。
- 修正版でHTTP25件を再実行し全成功。reset-passwordの正規化後のno-store/no-referrer/noindex、SPA・API・旧301を再確認。[通常DNSの追加smoke46370767522](https://github.com/misato729/world-history-practice/actions/runs/46370767522)は画面/API/DB読み取り3件すべて成功。Fly・DBの追加変更なし。

追加の引き継ぎ：`docs/workflow/handoffs/2026-11-30T07-04-32-267Z-r330.json`。

公開HTTP応答はNetlify後処理後の60619bytes、SHA-256 `d02145358c7bfdb4a6fe98352057dedea11c54a36a57918526c390ff958ac2ee`。独立担当は生成元との差を本文非出力で照合し、Netlifyを示すscript213文字の挿入1箇所のみ、元内容の変更/削除なしを確認。生成元と公開応答の指紋を混同しない。修正後の公開SSR/SPA・設定保持・送信範囲も独立レビューPASS。

初回本番smoke失敗は評価1として履歴へ残し、修正後の外部smoke成功と区別する。この時点ではPC/SP未達のため合格評価・doneに進めず、末尾の確認後に評価2を行う。

CI/初回評価保存の引き継ぎ：`docs/workflow/handoffs/2026-11-30T07-08-19-594Z-r331.json`。

## 通常ブラウザー・PC/SPの最終確認

07:26:03Zに接続元ルーターDNSの応答がNOERRORへ更新された。07:30:31Zまでに独立担当domain_reviewが、DNS/hosts設定変更やoverrideなしの通常Chromeで新URLへの接続と実操作を確認しPASS。

- PC1440×900とSP390×844で、トップ、メニュー、模試6アコーディオン、有料子リンク4件のpremium誘導、試験概要、規約、premium、ログイン→forgot-passwordを操作。ログイン/再設定の入力欄は合成値を入力するだけとし送信0件。
- 匿名accountは新URLのloginへredirect条件を保持して案内。直接GETした無料演習 /practice/1/1 は実API読込が完了し、4radio/1formとAPI正常を確認。回答・次へ・履歴保存は行っていない。
- 旧terms?from=legacy#domain-checkから新terms/?from=legacy#domain-checkへ遷移。既存の末尾slash正規化以外のpath/query/fragmentを維持し、PC/SPで規約画面の表示まで確認。
- 測定した全画面で横overflowなし。SP演習操作要素の横範囲外0件。PC/SPトップ・forgot及びSPメニュー/ロック表示の視覚確認で意図しない重なり・はみ出しなし。viewportを復元し、新URLのタブを成果物として保持。
- 安全な結果は `local-only/domain-migration-20261130/ui-safe-proof.json`。問題文・正答・認証情報・HTML本文は保存しない。

接続元のcurl/NodeのOS名前解決は同時点でもENOTFOUNDが残り、ローカルsmokeは画面DNS失敗/API・DB成功だった。通常Chromeの成功や外部GitHub smoke3/3成功と分けて記録する。端末のDNS設定変更は本依頼の対象外として行わない。このCLI固有のキャッシュ残存を、本番障害・ブラウザー実操作未達と同一視しない。実ログイン・Checkout・メール配送・パスワード変更・全問/回答保存は未実行（今回の依頼の対象外）。

記録コミット `82ac1064d6ac5b18eccf9b4c3ea9e7d8f05d39ad` もmainへpush済み、[必須CI46371453088](https://github.com/misato729/world-history-practice/actions/runs/46371453088)のharness/verify成功。skip netlifyにより最終公開deploy 6b0d1f593a71c65b79544b54は維持。UI完了を反映した記録のみを追加送信し、そのCIも完了まで確認する。

完了評価/引き継ぎ：`docs/workflow/handoffs/2026-11-30T07-31-54-747Z-r332.json`。

完了評価/引き継ぎ：`docs/workflow/handoffs/2026-11-30T07-31-56-083Z-r333.json`。

## 追加依頼：更新履歴への告知（2026-11-30）

ユーザー「更新履歴にURL変更した旨を追加しておいてください」により、本番の更新履歴へ2026-11-30付で「サイトURLを https://world-history.misato-lab.com/ に変更しました。旧URLからも新URLへ自動的に移動します。」を1件追加した。

- 既存3件を公開APIからローカル専用の控えに保存。既存の管理API POST /api/v1/admin/updatesだけを使用し、ID4を追加、全4件となった。既存管理者のid/role/auth_versionをサーバー内だけで読み、既存issuerで60秒以内のtokenを一時使用。有効/61秒後無効を検査し、token・秘密値・個人情報をファイルやログへ保存しない。管理者の新規作成・昇格・パスワード変更なし。
- 同一プロセス内の別GETと公開API GETで再読込し、既存3件の全公開項目deepEqual、新規1件だけ追加を確認。再実行は既存告知を検出してPOSTせずskip、4件のまま不変。
- 安全な件数・ID・比較結果は local-only/domain-migration-20261130/update-notice-safe-proof.json。追加前/後の公開一覧控えも同じGit除外ディレクトリに保持。既存管理APIの1行INSERTのみで、問題・採点規則・利用者・履歴・決済の変更なし。配信設定・サーバーイメージ・コード変更、再デプロイは不要。
- 独立担当domain_reviewによる事前レビュー成功。最終前後比較も独立PASS。PC1440×900/SP390×844の通常Chromeで更新履歴4件・告知が最上段1件・日付と新URLの表示、重複なし、長URLの折返し、横overflow/行の範囲外0、視覚確認の重なり/クリップなしを確認。viewport復元済み。安全なUI証跡は update-notice-ui-safe-proof.json。

この追加依頼はデータ追加のみであり、今回の追記はローカル作業記録として保持する。新たなcommit/pushは行わない。

追加告知の検証時点では、この端末の通常Node smokeも画面/API/DBの3件すべて成功し、以前のCLI名前解決制約も解消した。

告知追加の評価/完了記録：`docs/workflow/handoffs/2026-11-30T07-46-10-411Z-r334.json`。

告知追加の評価/完了記録：`docs/workflow/handoffs/2026-11-30T07-46-11-480Z-r335.json`。
