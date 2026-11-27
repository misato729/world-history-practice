# 毎日の本番スモークテスト

`.github/workflows/smoke.yml` の `Daily production smoke` は毎日09:17日本時間（cron `17 0 * * *`、UTC）に実行する。GitHubの混雑時は開始が遅れることがある。Actionsの同ワークフローから `Run workflow` で手動実行もできる。

## 確認範囲

| 対象 | 確認内容 |
| --- | --- |
| Netlify `/` | HTTP 200、HTML、世界史ラボの表記 |
| Fly `/api/v1/health` | HTTP 200、JSON、statusとアプリ名 |
| Fly `/api/v1/updates` | HTTP 200、JSON配列、各項目のID・日付・内容の型。公開更新履歴のSELECTによるDB疎通 |

公開先はスクリプト内の固定URLを使い、シークレット・依存パッケージのインストールは不要。GETだけを送り、ログイン・回答・決済・DB更新は行わない。画面とAPIを個別に監視するHTTPテストで、ブラウザーでのJavaScript初期化、画面からAPIへの接続、会員演習、決済の正常性を保証しない。公開URL変更時は `scripts/smoke.mjs` の対象も更新する。

各リクエストは本文取得を含め20秒で打ち切り、失敗時は5秒待って最大3回試す。1項目でも全試行に失敗すると終了コード1でActionsを失敗にする。ログには項目名・試行数・合否だけを残し、応答本文や例外詳細は出さない。ジョブ上限は5分、同時実行を直列化する。

失敗時はActionsのログで項目を確認する。通知はGitHubのActions通知設定に従う。定期実行はデフォルトブランチ上のワークフローが対象であり、リポジトリの非活動などによる停止の詳細は[GitHub公式のschedule仕様](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)を参照する。

## ローカルでの確認

```sh
node --test scripts/smoke.test.mjs
node scripts/smoke.mjs
```

2026-11-27：正常応答・空の更新履歴・一時障害からの復帰と、HTTP失敗・APIへのHTML応答・JSON構造不一致・不正JSON・タイムアウトの検出を合計7テストで確認。上記の本番公開3URLも実スクリプトで全件成功した。既存CIのharnessへ7テストを追加し、以後のpush/PRでも監視ロジックの回帰を検出する。アプリ本体は変更しておらず、ローカルの全体ビルドは実施していない。
