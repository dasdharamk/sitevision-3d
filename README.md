# SiteVision 3D · v1.0

**3D現場点検・管理システム** · Developed by **DAS DHARAM KUMAR**

Explore a factory in 3D, select a machine and review its condition, photos and maintenance history. This independent portfolio project runs locally with a Japanese and English interface. It has no affiliation with SHREWD SEKKEI.

3D空間から設備を選び、状態・写真・点検履歴を確認できる個人制作のアプリです。日本語と英語に対応し、データは使用中のPCに保存されます。株式会社シュルード設計との提携関係はありません。

> **Demonstration data / デモデータ**  
> A fresh installation creates **9 sample assets, 9 AI-generated equipment images and 18 fictional records**. The images illustrate equipment types. They do not document real inspections.  
> 初回起動時に設備9台、AI生成画像9枚、架空の点検・保全記録18件が登録されます。すべてデモ用です。

## Dashboard / ダッシュボード

### 日本語

[![日本語のダッシュボード。左に3D工場、右に設備9台の一覧](docs/screenshots/dashboard-ja.png)](docs/screenshots/dashboard-ja.png)

### English

[![English dashboard showing nine machines and their condition indicators](docs/screenshots/dashboard-en.png)](docs/screenshots/dashboard-en.png)

## Features / 主な機能

| Capability | 操作・機能 |
| --- | --- |
| Rotate, pan, zoom, reset and expand an original Three.js factory scene. Select a mesh, label or list row. | 回転・移動・拡大縮小・視点リセット・全画面表示。モデル、ラベル、一覧から設備を選択できます。 |
| Register, edit, search and delete equipment. Dashboard counts are calculated from saved data. | 設備の登録・編集・検索・削除。保存データから状態別の件数を集計します。 |
| Filter by green **Normal**, yellow **Inspection required** or red **Abnormal**. | 緑の「正常」、黄の「要点検」、赤の「異常」で一覧を絞り込みます。 |
| Record inspections and maintenance. Older entries preserve the latest recorded condition. | 点検・保全の履歴を追加できます。過去の記録を追加しても最新の状態は維持されます。 |
| Preview, upload and individually delete photos. Export all records as UTF-8 CSV. | 写真のプレビュー・保存・個別削除、全履歴のCSV出力に対応します。 |
| Switch between 日本語 and EN. The browser remembers your selection. | 表示言語はブラウザーに保存されます。 |

## Installation / インストール

Use Python 3.13 and a WebGL 2 browser such as Chrome or Edge. Download or clone the project and open PowerShell in the folder containing **app.py**. The initial Python package installation needs internet access. Rendering uses the bundled Three.js files.

Python 3.13 と WebGL 2 対応ブラウザーを推奨します。プロジェクトを展開し、**app.py** があるフォルダーで PowerShell を開きます。初回の依存パッケージ取得にはインターネット接続が必要です。

### Windows

```powershell
.\start.bat
```

The launcher creates a local virtual environment if needed. For manual setup with Python 3.13 on PATH, use these commands instead.

起動スクリプトは必要に応じて仮想環境を作成します。手動でセットアップする場合は以下を実行します。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

Open [http://127.0.0.1:5000](http://127.0.0.1:5000). Keep the terminal open. Stop the server with Ctrl+C before restarting it. Windows reserves port 5000 exclusively.

上記のURLを開いてください。起動中はターミナルを開いたままにし、再起動前に Ctrl+C で停止します。ポート5000の二重起動を防止しています。

## Try the demo / デモの操作

1. Select **M-401**. Compare the red status with the most recent inspection and open the **AI demo image**.  
   **M-401** を選択し、赤い状態表示と最新の点検内容を確認して「AI生成・デモ用」の写真を開きます。
2. Choose **Add record**, select **Maintenance**, enter a note and save. Check the count and color change if you changed the status.  
   「記録を追加」で「保全」を選び、内容を入力して保存します。状態を変更した場合は集計と色の変化を確認します。
3. Left-drag to rotate, right-drag to pan and scroll to zoom. Use the home button to reset.  
   左ドラッグで回転、右ドラッグで移動、ホイールでズームします。ホームボタンで視点を戻せます。

## Technology / 技術構成

| Layer | Implementation |
| --- | --- |
| Interface | HTML5, CSS Grid and Flexbox, JavaScript ES modules |
| 3D | Three.js r170, OrbitControls, WebGL 2, procedural geometry and raycasting |
| Server | Python 3.13, Flask, Werkzeug and Pillow |
| Storage | SQLite, parameterized SQL, JPEG BLOBs and CSV export |

See the [source walkthrough and interview guide](STUDY_GUIDE.md) for the architecture, API, Japanese vocabulary and examples. The [Three.js license](static/vendor/LICENSE) is bundled with the viewer.

## Data and limitations / データと制約

- Only a new database imports the [demo assets](demo/assets/). Each JPEG is named for its equipment code. Each asset receives one maintenance entry and one inspection dated relative to first launch. Demo notes carry a `[DEMO]` prefix in storage and CSV. Existing installations are left intact. Deleted samples stay deleted.
- User-entered text is preserved. The interface translates bundled names and demonstration notes. CSV uses stored text and stable English column headings. It includes all records regardless of filters and excludes image files.
- The local database is `instance/site.db`. Back it up with the app stopped. Deleting equipment permanently removes its records and photos. Deleting a photo removes only that photo from the database.
- Uploads accept still JPEG, PNG or WebP up to 5 MiB and 20 megapixels. Saved JPEGs have a maximum long edge of 1920 pixels. Keep originals separately.
- V1 is a single-user loopback demo with no authentication, live sensor feeds or production hosting. Layout follows registration order in rows of three. Area is searchable metadata. Labels can overlap at some angles. Hide them or use the equipment list.

既存のデータベースにはデモデータを追加しません。バックアップはサーバー停止後に行ってください。設備を削除すると関連履歴と写真も削除されます。写真の個別削除では設備や履歴は残ります。入力した文章は翻訳されません。ローカルでの一人用デモを想定し、認証や実機センサー連携には対応していません。

## Tests / テスト

```powershell
.\.venv\Scripts\python.exe -m unittest -v
```

The tests create temporary databases. They check first-run data and image associations, persistence, validation, equipment changes, history, CSV, photo management and duplicate server protection.

テストは一時データベースで実行されます。使用中の設備・履歴・写真には影響しません。

