# SiteVision 3D | ソースコード学習ガイド

**3D現場点検・管理システム** · DAS DHARAM KUMAR

## 1. Start with one action / 操作から理解する

Open [the dashboard](http://127.0.0.1:5000) after following the [startup instructions](README.md). Select M-401 and read its history. In the browser's developer tools, open Network, select Fetch/XHR and select another asset. Look for a GET request ending in a number. That number is the database key. The equipment code on the screen is a separate, editable field.

設備をクリックすると、内部 ID を使って詳細を取得します。画面に表示する設備コードを変更しても、内部 ID は変わりません。

Use the automated tests for exercises that change data. The running dashboard saves real changes immediately, including deletions.

```text
index.html + style.css       structure and appearance
          ↓
main.js  ←→  viewer.js       UI events, geometry and picking
   ↕ HTTP with JSON responses or image and CSV downloads
app.py                       Flask routes, validation and SQL
   ↕
instance/site.db             SQLite tables and photo bytes
```

## 2. File map / ファイル構成

| Path | What to look for |
| --- | --- |
| [start.bat](start.bat) | Selects the project directory, prepares the virtual environment if missing, checks imports and runs Python. |
| [requirements.txt](requirements.txt) | Pins Flask and Pillow. Python supplies sqlite3, csv, io and datetime. |
| [app.py](app.py) | Defines the Flask application, database setup, validation, routes and local server. Read the main guard at the bottom first. |
| [templates/index.html](templates/index.html) | HTML returned by index(). The import map points the module name three to a local file. |
| [static/css/style.css](static/css/style.css) | Theme, layouts, camera buttons, status indicators, dialog and breakpoints. |
| [static/js/main.js](static/js/main.js) | Translation dictionary, requests, state, search, forms, preview and About. |
| [static/js/viewer.js](static/js/viewer.js) | Model builders, lighting, rendering, camera, picking and label positions. |
| static/vendor/ | Three.js, OrbitControls and their license. These are third-party dependencies. The factory geometry is project code. |
| docs/screenshots/ | Japanese and English dashboard captures from a clean installation. |
| demo/assets/ | Nine AI-generated JPEGs, one per sample code. The running app reads images from SQLite. |
| [test_app.py](test_app.py) | Python unittest cases using temporary databases and Flask's test client. |
| [.gitignore](.gitignore) | Keeps runtime data, private files, environments and test tools out of normal Git additions. |
| instance/site.db | Created at startup. Back up with Flask stopped. Contains equipment, history and photos. |

## 3. HTML and CSS / 画面構成とスタイル

HTML describes elements. CSS describes their appearance. JavaScript changes their content and handles events.

- The header contains the **SiteVision 3D** brand, language controls and About. The CSV anchor uses a normal browser download. The registration button opens a form.
- The **stats** section starts empty. JavaScript adds four buttons. The **stage** holds HTML labels, camera tools and a canvas inserted by Three.js. The **rows** container holds equipment buttons.
- One native **dialog** is reused for details, editing, new records and About. Calling showModal() places it above the dashboard. The heading labels the dialog for assistive technology.
- In CSS, a dot selects a class such as `.viewer`, while a hash selects one ID such as `#stage`. Custom properties like `--normal` keep colors consistent. The badge also includes a text label.
- Grid divides the dashboard into a flexible scene and a bounded inventory column. Flexbox aligns buttons inside each toolbar. At 1000 px and below, the list moves beneath the viewer. At 740 px and below, cards form two columns. Smaller breakpoints adjust button sizes and spacing.
- The stage is positioned relatively so the absolutely positioned pins can use coordinates inside it. The full class expands the viewer to the viewport. Escape exits this mode when a dialog is closed.

**Practice / 練習** — Resize the browser and inspect the computed grid-template-columns for .layout. Toggle labels and notice that only the HTML overlay disappears.

## 4. JavaScript / ブラウザー側の処理

Read [main.js](static/js/main.js) from its event handlers at the bottom, then jump to the functions they call.

| Action | Code path and result |
| --- | --- |
| Initial page load | translate() fills text. refresh() awaits api(), stores items and the server date, then calls draw(). A dynamic import loads viewer.js separately so list operations remain available when WebGL is unavailable. |
| Counts and search | draw() counts all items by status. It matches a lowercased query against name, code, area and translated type. Search and status filters change the list only. Clicking a card clears the query and sets the status filter. |
| Language | words stores Japanese and English separated by a vertical bar. t() selects one translation. translate() updates the document language, title, labels and controls. localStorage remembers the choice in this browser. displayName() and recordText() localize bundled names and marked notes. User text stays in its original language. |
| Details | A row button supplies data-id. A model or label supplies the same numeric ID. detail() fetches records and photo IDs and calls openDialog(). esc() encodes user text before HTML insertion. |
| Register or edit | edit() builds inputs. form() chooses a path and method. bindForm() prevents the default page reload, creates FormData, disables the submit button and awaits the response. |
| Save | refresh() reloads the database list. The viewer rebuilds the geometry and keeps the camera when the asset count is unchanged. dialogVersion prevents stale responses from taking over a newer dialog. |
| Delete | A confirmation precedes DELETE. A successful response has no JSON body. The dialog closes and refresh() updates counts and scene. Related records and photos are deleted permanently. |
| Inspect or maintain | The record form sends day, kind, status and note. The history displays newest dates first. Updating status through Edit alone creates no history entry. |
| Upload | The file input checks declared type and size. An object URL gives a local preview. The image load handler revokes the temporary URL. Save photo uploads the file. The returned detail view shows clickable thumbnails. |
| Export | The link requests /records.csv. All records are included regardless of the current search. Photos are excluded. |
| About | The about button reuses openDialog() to display the version, independent project description, developer and local storage information. |

**What does await do?** A request takes time. await pauses that async function until its promise settles. Other browser events can still run. This explains why closing a dialog during a save needs a check before reopening details.

**Why two validation steps?** Browser checks give quick feedback. A client can send requests without using the form, so Flask must validate the same data independently.

## 5. Three.js / 3D表示の仕組み

Read [viewer.js](static/js/viewer.js) in three passes.

### A. Build an object

part() combines geometry and a material into a mesh. box(), cyl() and ring() produce common parts. machine() groups them in local coordinates. A tank uses a cylinder, a flattened sphere, rails and a ladder. Motors have cooling fins. Pumps add a housing and curved connections. A cooling unit uses vents and circular fan grilles.

pipe() shortens straight segments near corners. A quadratic Bézier curve joins the segments. TubeGeometry sweeps a circular section along that path. platform() adds supports, pipe bridges and markings.

### B. Place and draw

update() groups equipment by database ID. The remainder `i % 3` gives a column. `Math.floor(i / 3)` gives a row. For index 4, the result is column 1 and row 1, the middle of the second row. The area text is searchable metadata. It does not specify coordinates.

viewer() creates a scene, orthographic camera and WebGL renderer. Orthographic projection keeps equal-sized parts at the same apparent scale regardless of distance. Hemisphere light fills shadows and a directional light casts them. render() runs when the view changes. ResizeObserver recalculates the projection when the panel changes size. Old geometries and materials are disposed during rebuilds to release graphics resources.

### C. Interact

- OrbitControls handles rotation, pan and wheel zoom. The plus and minus buttons clamp zoom to 0.45–6. reset() restores position, target and zoom.
- A click moving more than five pixels is treated as a drag. Canvas pixel coordinates become normalized coordinates from −1 to +1. The Y axis is inverted because screen Y increases downward.
- Raycaster finds the closest intersected mesh. Its parent group's userData.id identifies the asset. select(id) calls the detail function passed in by main.js.
- To draw a label, render() projects its 3D anchor through the camera and converts the result to CSS percentages. Projection goes from a 3D point to the screen. Picking goes from the screen into the scene.
- Green means 正常, yellow means 要点検 and red means 異常. Status bars and pins use the saved condition. These are manually recorded observations.

## 6. Python, Flask and SQLite / サーバーとデータベース

In [app.py](app.py), decorators such as `@app.get("/api/assets")` connect an HTTP method and URL to a Python function. The main guard creates SiteServer, reserves the loopback port exclusively on Windows, then runs init_db() inside an application context before serving requests. Importing the module in tests lets the test choose a temporary database first.

db() opens a connection on demand and stores it in Flask's g object for the current context. sqlite3.Row supports access by column name. The teardown function closes the connection. A connection's with block commits successful writes and rolls back on exceptions.

### Tables / テーブル

| Table | Fields | Relationship |
| --- | --- | --- |
| assets | id, code, name, type, area, status | One row per asset. Numeric primary key and unique code. |
| records | id, asset, day, kind, status, note | Many observations can reference one asset. |
| photos | id, asset, image, demo (v2) | Many JPEG byte arrays can reference one asset. image is a BLOB. |

init_db() checks PRAGMA user_version. Initial setup creates nine sample assets, nine AI-generated photos and eighteen fictional records once. Version 2 marks sample photos with demo=1 and prefixes demo notes with [DEMO]. Existing version 1 databases remain unchanged. An empty list after deleting every asset remains empty on restart. PRAGMA foreign_keys enables the ON DELETE CASCADE relationships on each connection.

### Read a real query / SQLを読む

```python
db().execute("SELECT * FROM assets WHERE id=?", (aid,)).fetchone()
```

SELECT reads columns, FROM identifies the table and WHERE restricts rows. The question mark is a value placeholder. The comma makes (aid,) a one-element Python tuple. Binding the value separately lets the driver handle text such as O'Brien safely. fetchone() returns one row or None.

listing() uses a subquery to find the latest record date for each asset. detail() sorts by day and then id descending. record() inserts the new history row and updates the asset only when its date equals the maximum date for that asset. ISO dates sort chronologically as text. On the same day the last submitted record wins. Backdating preserves the newer current status.

**Example** — Record an alarm on 2025-05-10, then enter an older normal inspection for 2025-05-01. Both rows remain in history. The current status remains alarm. See test_history_and_csv().

## 7. API reference / API一覧

Paths below are relative to http://127.0.0.1:5000. Replace {id} with an internal number. Writes use the X-SiteVision header with value 1. This is a request check and provides no user identity. Form submissions use FormData. Most successful requests return HTTP 200.

| Method | Path | Input or response |
| --- | --- | --- |
| GET | / | HTML dashboard |
| GET | /static/{path} | Flask serves CSS, scripts and local libraries |
| GET | /api/assets | JSON items and server date today |
| POST | /api/assets | code, name, type, area, status → new id |
| GET | /api/assets/{id} | Asset fields, records and array of photo IDs |
| PUT | /api/assets/{id} | All five asset fields → updated id |
| DELETE | /api/assets/{id} | Removes the asset and dependents, returns 204 |
| POST | /api/assets/{id}/records | day, kind, status, note → asset id |
| POST | /api/assets/{id}/photos | Multipart field photo → asset id |
| DELETE | /api/assets/{id}/photos/{pid} | The trash button asks for confirmation. Only the photo matching both IDs is removed. Returns 204 or 404. |
| GET | /photos/{id} | JPEG bytes using the photo ID |
| GET | /records.csv | UTF-8 CSV attachment with a byte order mark |

**Validation and errors**

- Code allows 1–20 ASCII letters, digits, underscores or hyphens, beginning with a letter or digit. The server normalizes to uppercase. Name allows 60 characters and area 30. Type is tank, motor, pump or unit. Status is normal, check or alarm.
- kind is inspection or maintenance. A record requires a valid YYYY-MM-DD date no later than the server date and a nonblank note up to 1000 characters.
- Pillow decodes still JPEG, PNG or WebP files up to 5 MiB and 20 million pixels. The request limit is 6 MiB including form overhead. The server applies orientation, limits the long edge to 1920 pixels and saves a new JPEG. Keep source files separately.
- export() joins records to assets. csv.writer quotes commas and line breaks. A leading apostrophe protects cells starting with common spreadsheet formula characters. The CSV reflects current equipment names, codes and areas.
- HTTP 400 means invalid fields, 403 indicates the missing write header, 404 means a resource was not found, 409 means duplicate code, 413 indicates excess size, 415 means an unsupported image and 503 indicates a database error. api() throws on a failed response and report() presents feedback.

## 8. Tests and troubleshooting / テストと確認方法

Run from the project directory in PowerShell.

```powershell
.\.venv\Scripts\python.exe -m unittest -v
```

Read setUp() first. It points DATABASE to a temporary path before init_db(). The nine tests check demo photo associations, duplicate server rejection, seed behavior after deletion, reopening stored data, CRUD, rejected input, history and CSV, photo validation and individual photo deletion. Flask's test client calls the application without opening a network port. Browser rendering requires separate checks.

| Symptom | First check |
| --- | --- |
| Old UI after an update | Restart Flask if templates were cached, then hard refresh the page. |
| List works but scene is missing | Check WebGL 2 support, graphics acceleration and browser console errors. |
| Count exceeds visible rows | Clear the search and click Total equipment. Counts cover all assets. |
| Saved status seems unchanged | Compare the submitted date with the latest record. |
| Labels overlap | Rotate, zoom, toggle Labels or select from the list. |

Before sharing, review `git status --short --untracked-files=all`. Keep actual photos, CSV files, private notes, secrets and instance/site.db local. An ignore rule does not remove a file that was already tracked.

## 9. Japanese technical vocabulary / 技術用語

| 日本語 | 読み方 | Meaning |
| --- | --- | --- |
| 現場 | げんば | Work site |
| 設備 | せつび | Equipment |
| 点検 | てんけん | Inspection |
| 保全 | ほぜん | Maintenance |
| 履歴 | りれき | History |
| 要点検 | ようてんけん | Inspection required |
| 異常 | いじょう | Abnormal condition |
| 配管 | はいかん | Piping |
| 登録・更新・削除 | とうろく・こうしん・さくじょ | Create, update, delete |
| 検索 | けんさく | Search |
| 入力検証 | にゅうりょくけんしょう | Input validation |
| 永続化 | えいぞくか | Persistence |
| 主キー | しゅキー | Primary key |
| 外部キー | がいぶキー | Foreign key |
| 非同期処理 | ひどうきしょり | Asynchronous processing |
| 座標変換 | ざひょうへんかん | Coordinate transformation |
| 正投影 | せいとうえい | Orthographic projection |
| 交差判定 | こうさはんてい | Intersection testing |
| 例外処理 | れいがいしょり | Exception handling |

## 10. Interview practice / 面接練習

**1. どのようなアプリですか？ What does it do?**

工場設備を3Dで選び、状態・点検履歴・写真を確認できる個人制作のアプリです。  
It is an independent project where an operator can select equipment in 3D and review its condition, inspection history and photos.

**2. Flask を選んだ理由は何ですか？ Why Flask?**

小規模なアプリで、URL と Python 関数の関係を理解しやすいからです。  
Flask makes it easy to connect each URL to a small Python function and test that function through HTTP.

**3. なぜ SQLite を使いましたか？ Why SQLite?**

別のデータベースサーバーが不要で、ローカル環境で簡単に起動できます。  
A local file is enough for a single-operator demo. For many simultaneous writers I would evaluate a server database.

**4. 3Dモデルはどのように作りましたか？ How were the models built?**

円柱や直方体などを組み合わせ、設備ごとにグループ化しました。  
I assembled meshes from basic shapes and grouped the parts so one ID represents a complete machine.

**5. クリックした設備をどう判定しますか？ How does selection work?**

画面座標を変換し、レイキャスターで最初に交差する部品を調べ、親グループの ID を取得します。  
A ray from the camera intersects a mesh. The parent group's ID tells Flask which asset to load.

**6. SQL インジェクションをどう防ぎますか？ How are SQL values handled?**

SQL 文のプレースホルダーに値を別々に渡します。  
I bind input values separately from the SQL text and validate fields before saving.

**7. 写真の拡張子だけで判断しますか？ How do you validate a photo?**

サーバーで画像を読み込み、形式・容量・画素数を確認して JPEG に変換します。  
Pillow decodes the actual image. The app checks limits and stores a re-encoded JPEG.

**8. 過去の点検記録を追加するとどうなりますか？ What happens when a record is backdated?**

履歴には追加しますが、より新しい記録がある場合は現在の状態を維持します。  
The older entry is kept. Only an entry on the latest date updates the current condition.

**9. どんな不具合を修正しましたか？ Describe a bug you fixed.**

保存中に画面を閉じても、遅れて届いた応答で詳細画面が再表示されることがありました。表示状態と世代番号を確認するようにしました。  
A late save response could reopen a closed dialog. The handler now checks that the same dialog is still open. A delayed-response browser test verifies the fix.

**10. 本番運用に向けて何を改善しますか？ What would you improve for production?**

認証・権限管理・監査ログ・バックアップを整備し、同時利用のテストを行います。  
I would add authentication, permissions, auditing and backups, then test concurrent use. V1 is a local demonstration with a generated layout.
