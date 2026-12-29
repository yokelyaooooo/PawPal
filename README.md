<h1 align="center"><img src="assets/mark.svg" width="42" alt=""> PawPal 桌宠</h1>

<p align="center">
  你点击，它伸爪。你打字，它敲键盘。<br>
  14 只伙伴 · 23 个动作 · 3 款桌面玩具
</p>

<p align="center">
  <img src="docs/Mouse.gif" width="840" alt="下方依次高亮鼠标操作。黑猫煤球跟着指针跑，单击时伸爪，按住拖动时推文件夹，滚动滚轮时翻身打滚。">
</p>

<p align="center">
  <a href="#快速开始">安装</a> ·
  <a href="#鼠标和键盘">互动</a> ·
  <a href="#桌面玩具">玩具</a> ·
  <a href="#伙伴与换装">换装</a> ·
  <a href="#拍照和表情">相机</a> ·
  <a href="#开发与打包">打包</a>
</p>

PawPal 是一款适用于 **Windows 和 macOS** 的桌面宠物应用。小动物跟在光标旁边，系统指针保持原样。桌宠、指针装饰和桌面玩具默认都允许鼠标穿透，你可以照常点击、选中文字、滚动页面和拖放文件。无需账号，安装后可以离线使用。

## 快速开始

在 [Releases](https://github.com/yokelyaooooo/PawPal/releases) 的 **Assets** 中按系统选择安装包。如果还没有对应的文件，可以[从源码运行](#开发与打包)。

| 系统 | 如何打开 |
| --- | --- |
| Windows 10 / 11 x64 | 运行文件名含 `Setup` 的 EXE 安装，或直接打开含 `Portable` 的免安装版。 |
| macOS · Apple 芯片 | 打开文件名以 `arm64.dmg` 结尾的镜像，将 PawPal 拖到「应用程序」。 |
| macOS · Intel 芯片 | 选择文件名以 `x64.dmg` 结尾的镜像，安装方式相同。 |

Windows [安装向导](docs/setup.png)会自动补上 `PawPal` 文件夹。比如选择 `D:\Apps`，实际安装到 `D:\Apps\PawPal`。直接选择已有的 `PawPal` 文件夹也可以，不会再套一层。

1. 打开 [我的桌宠](docs/home.png)，在「选择伙伴」里点一只喜欢的小动物。点名字旁的铅笔可以给它起名。
2. 确认右侧「桌面跟随」已开启，在「移动拖尾」里选爪印。**把鼠标移出控制面板**，再快速划过桌面，看它一路小跑，留下脚印。
3. 点右上角 **×** 隐藏面板，伙伴会继续跟随。从 Windows 系统托盘或 Mac 菜单栏可以重新打开面板、暂停跟随或退出 PawPal。

> 只想保留原来的箭头？在「我的桌宠 → 指针玩具」选「系统」，桌宠仍会跟随。想让它离文字远一点，可以调大「跟随距离」，或在「偏好设置」打开「自动淡出」。

## 鼠标和键盘

下表是默认动作。可以先在左侧预览区试一遍，再到 [动作设置](docs/actions.png) 里更换反应。例如，把「滚动滚轮」改成「翻跟头」，点右侧 ▶ 就能预览。选「无反应」可以单独关闭这一项。

| 你来试试 | 伙伴的反应 |
| --- | --- |
| 单击左键、右键或中键 | 分别用左爪、右爪或两只爪子拍向点击位置。 |
| 按住左键，拖动文件或窗口 | 身体前倾，伸出前爪，迈着小短腿推着跑。 |
| 滚动滚轮 | 躺下打个滚，露出肚皮再翻回来。 |
| 快速左右摇晃鼠标 | 晃得晕乎乎。 |
| 调整系统音量 | 张嘴喵一声。默认静音，点预览区的小喇叭可开启音效。 |
| 停下鼠标 | 默认 10 秒后打盹，再动鼠标就伸懒腰。可把「闲置入睡」调到 3 至 120 秒。 |

动图中的文件夹用来示意拖动。PawPal 根据按住和移动的动作做出反应，拖选文字也可能触发。它不会读取或移动你拖动的文件。

<p align="center">
  <img src="docs/Status.gif" width="528" alt="左边的橘猫歪头看旋转的爪印，右边戴兔耳头套的布偶猫交替敲击迷你键盘。"><br>
  <em>左边是「陪你等」，右边是「敲键盘」。</em>
</p>

- **等待**　Windows 出现系统等待或后台忙碌光标时，伙伴会抬爪陪你等。网页里的加载动画不会触发。macOS 可以在「动作预览」里手动播放。
- **打字**　敲键盘时，两只小爪子会轮流按下键帽。停下约 0.8 秒，或移一下鼠标，它就会收起键盘。

[观看完整跟随演示（MP4）](docs/PawPal.mp4) · [试试不同的指针玩具](docs/pointer.png)

## 桌面玩具

**先试试毛线球。** 在「我的桌宠 → 互动乐园」点一下毛线球，伙伴会在预览里玩。按住同一个按钮，把球拖出窗口再松手，就能在桌面上玩。

<p align="center">
  <img src="docs/Play-preview.gif" width="442" alt="橘猫撒娇打滚、兔耳布偶猫翻跟头、三花猫推文件夹，最后英短蓝猫追上毛线球并拍开它。"><br>
  <em>打滚 → 翻跟头 → 推着跑 → 追毛线球</em>
</p>

1. **扔出去**　打开 [玩具盒](docs/toybox.png)，点一下就能抛出玩具。蜂蜜毛线球会滚，薄荷铃铛球弹得远，小鱼抱枕很快就停下。一次只能放一件。
2. **等它来拍**　伙伴会追过去拍两下，然后回到光标旁。玩具留在桌面上。
3. **再玩一次**　在「玩具盒」里关闭「玩具鼠标穿透」，就能抓起玩具甩出去，或点一下让它弹开。此时只有玩具所在的小窗口会接收点击，桌宠仍然穿透。
4. **收回来**　点「收起玩具」或托盘菜单中的「收起桌面玩具」。关闭穿透后，也可以右键点玩具收回。

想让线球一直跟着箭头走，选「指针玩具 → 线球」。想看翻跟头，打开「玩具盒 → 一起动一动」。还可以从托盘或菜单栏的「互动一下」给伙伴喂小鱼干、摸摸头或比心。

[观看三款玩具的完整演示（MP4）](docs/Play.mp4)

## 伙伴与换装

<p align="center">
  <img src="docs/Stars.gif" width="576" alt="奶盖和星夜轮流挥手。两只伙伴戴着金色星星坠，坐下时露出粉色肉垫。"><br>
  <em>左边是卷角羊奶盖，右边是黑白奶牛猫星夜。</em>
</p>

选「小绵羊 → 奶盖」或「更多猫咪 → 星夜」，打开[宠物衣橱](docs/tuxedo.png)，点右上角的「星星坠」。可以单独戴挂坠，也可以和头套、衣服一起搭配。再点一次就能取下。

<p align="center">
  <img src="docs/Lamb.gif" width="528" alt="左侧是小羊棉花糖迈着小短腿跑步，右侧是穿上雾紫裙、戴蝴蝶结的小羊抱住红心。"><br>
  <em>小绵羊「棉花糖」的素装和雾紫裙</em>
</p>

选择「小绵羊 → 棉花糖」，在 [宠物衣橱](docs/dressing.png) 里穿上「雾紫裙」，回到「互动乐园」点「比心」，小羊就会把红心抱在怀里。雾紫裙自带蝴蝶结，戴上头套时会自动收起。

<p align="center">
  <img src="docs/Sheep.gif" width="528" alt="左边圆眼尖嘴的卷角羊奶盖抬起前蹄挥手，右边粉绒小羊桃桃双手捧杯喝水。"><br>
  <em>奶盖挥挥手，桃桃喝口水</em>
</p>

打开「互动乐园 → 玩具盒」，在「一起动一动」里点「挥挥手」或「喝口水」。所有伙伴都会这两个动作。想把挥手设为右键反应，可以在「动作设置」里的「右键单击」一栏选择它。

在「选择伙伴」里切换分组。再点一次已经选中的伙伴，它会对你比心。

- **经典伙伴**　黑猫、橘猫、边牧、熊猫、水豚。
- **更多猫咪**　英短蓝猫、布偶猫、暹罗猫、三花猫、美短银虎斑、黑白奶牛猫。
- **小绵羊**　奶油色的棉花糖、圆眼尖嘴的奶盖和戴小花的桃桃。头套会暂时收起卷角和小花。

<p align="center">
  <img src="docs/Dress-up.gif" width="696" alt="在宠物衣橱中给布偶猫雪糕戴上软糖兔头套，穿水手衫，单独取下头套，再戴上转一圈，最后全部脱下。"><br>
  <em>跟着光标给雪糕试穿「软糖兔」和「水手衫」。</em>
</p>

每只伙伴最初都不穿戴。衣橱里有 5 款头套、6 款衣服和一枚星星坠。再点一次已选款式就能取下单件。「全部脱下」只影响当前伙伴，其他伙伴会保留各自的搭配。

点「转个圈」看看背面，或点「跑两步」看看耳朵怎么动。想看得更仔细，点预览区右上角的**胶片按钮**，选择动作，拖动旋转视角，切到 0.25× 慢放或暂停后逐帧看。按 `Esc` 返回互动。

[十四只伙伴图鉴](docs/lineup.png) · [穿搭示例](docs/wardrobe.png) · [换装演示（MP4）](docs/Wardrobe.mp4)

## 拍照和表情

试试给翻到一半、露出肚皮的小猫拍张照。

1. 点预览左下角的风景名，从 [6 个场景](docs/scenery.png) 中选一个。风景只出现在预览和明信片里，不会改变桌面壁纸。
2. 在「互动乐园」点「撒娇打滚」。等它翻回来，再点预览右上角的相机，或在面板内按 `Ctrl + S`（Mac 用 `⌘ + S`）。
3. 在 [时光相机](docs/photo.png) 里拖动时间轴，回看最近 3 秒的预览姿势，停在喜欢的一帧。换伙伴、换装或切换场景后会重新记录。

| 成品 | 导出方法 |
| --- | --- |
| [明信片](docs/card.png) | 保留风景，可隐藏昵称和日期。复制或保存为 1600 × 1400 的 PNG。 |
| [透明贴纸](docs/sticker.png) | 同一帧只保留伙伴和动作特效。复制或保存为 1600 × 1600 的透明 PNG。 |
| [动态表情](docs/expressions.png) | 用当前装扮从 [9 个预设动作](docs/emotes.png) 中选一个，点「保存 GIF」。导出的透明动画为 384 × 384 像素，每 2.4 秒循环一次。 |

<p align="center">
  <img src="docs/PawPal.gif" width="176" alt="导出的透明 GIF 样张，兔耳布偶猫跳起比心。"><br>
  <em>雪糕穿上刚才那套衣服，选「比心」就能做出这张表情。</em>
</p>

## 专注与隐私

1. 打开 [专注时钟](docs/focus.png)，选择 1 至 120 分钟，点「开始专注」。开启「安静陪伴」后，伙伴会趴下休息，收起玩具，暂停互动音效和拖尾。
2. 隐藏面板后，计时会继续。在系统托盘或菜单栏打开「专注时钟」可以暂停、继续或结束本轮。退出应用会停止计时。
3. 完成一轮后，伙伴会比心并尝试发送本地通知。右上角显示今日完成的轮数和分钟数。提前结束和休息不计入统计，跨天按完成时间归属。
4. 点「休息 5 分钟」，伙伴会捧杯喝水，时间到再挥挥手。下次开始专注时会沿用上次的专注时长。

「喝水提醒」默认关闭，可选每 30、45、60 或 90 分钟一次。提醒会在专注中暂缓，解锁或唤醒电脑后重新计时。提醒不会自动开启已暂停的桌面跟随。

- **暂停跟随**　在 [偏好设置](docs/preferences.png) 可开启全局快捷键 `Ctrl + Shift + P`（Mac 用 `⌘ + Shift + P`）。默认关闭。暂停跟随时，原生输入组件也会停止。
- **键盘活动**　打字动作只判断近期是否有输入，不读取按键内容。Windows 根据最近输入时间排除鼠标活动，可能误判或漏判。macOS 查询距上次按键的时间。选「动作设置 → 键盘活动 → 无反应」可停止这项检测。
- **本地数据**　相机只在内存中保留预览姿势，不截取桌面。昵称、装扮和设置保存在本机的 `preferences.json`，同目录的 `preferences.json.bak` 用于恢复。

<details>
<summary>桌宠没出现、只跟随不拍爪，或玩具拖不动？</summary>

- **看不到伙伴**　打开「桌面跟随」，把光标移出控制面板。独占全屏、锁屏或部分系统窗口可能遮挡桌宠。
- **能跟随但没有动作**　先检查「动作设置」和「安静陪伴」。若「偏好设置」显示鼠标按键组件未连接，暂停再恢复跟随即可重试。
- **抓不起桌面上的玩具**　默认会点到玩具下方的应用。要抓取玩具，请关闭「玩具鼠标穿透」。安静陪伴计时期间要先暂停计时才能放出玩具。
- **查找配置文件**　Windows 默认在 `%APPDATA%\pawpal`，macOS 默认在 `~/Library/Application Support/pawpal`。

</details>

## 开发与打包

使用 Node.js 24 和 npm。Windows x64 需要 .NET Framework 4.8 的 C# 编译器和 WPF，macOS 需要 Xcode Command Line Tools。启动与打包脚本会编译当前平台的输入组件。

```sh
git clone https://github.com/yokelyaooooo/PawPal.git
cd PawPal
npm ci
npm start
```

请在目标系统上打包，产物保存在 `release/`。已装好依赖时，在项目根目录运行对应的 npm 命令即可。要一次完成安装依赖、测试、打包和产物检查，直接运行同一行的脚本。首次安装和打包需要联网。

| 打包目标 | 命令与脚本 |
| --- | --- |
| Windows x64 安装版和免安装版 EXE | `npm run dist:win`<br>PowerShell 脚本 `.\build-win.ps1` |
| macOS Apple 芯片和 Intel 各一份 DMG | `npm run dist:mac`<br>终端脚本 `bash build-mac.command` |

### Release 构建

打开 [PawPal Release](https://github.com/yokelyaooooo/PawPal/actions/workflows/pawpal.yml)，点 **Run workflow**。默认只构建和验证，可从 **Artifacts** 下载 Windows 和 macOS 安装包。

在默认分支手动运行时勾选 `draft`，或推送与 `package.json` 版本一致的 `vX.Y.Z` 标签，两端验证通过后会创建 GitHub Release 草稿，附两份 EXE、两份 DMG 和 `SHA256SUMS.txt`。发布前请核对签名和说明，手动点 **Publish release**。[工作流](.github/workflows/pawpal.yml) 不会覆盖已有的同名发布。

<details>
<summary>项目结构、测试命令和分发说明</summary>

| 入口 | 负责的内容 |
| --- | --- |
| [electron/main.cjs](electron/main.cjs) · [native](native) | 桌面窗口、托盘、多显示器和 Windows / macOS 的输入事件 |
| [src/core.js](src/core.js) · [src/stage.js](src/stage.js) | 配置、手势识别、动作切换和光标跟随 |
| [src/rig.js](src/rig.js) · [src/model.js](src/model.js) · [src/character.js](src/character.js) | 骨骼、步态、WebGL 2 角色和道具。无法使用 WebGL 2 时由 [src/pet.js](src/pet.js) 提供 2D 绘制 |
| [src/play.js](src/play.js) · [electron/toys.cjs](electron/toys.cjs) | 玩具的抛掷、碰撞和桌面小窗口 |
| [src/postcard.js](src/postcard.js) · [src/expressions.js](src/expressions.js) | 回看姿势、生成图片和循环表情 |

| 命令 | 检查内容 |
| --- | --- |
| `npm test` | 手势、计时、玩具物理、步态和装扮组合 |
| `npm run test:ui` | Electron 界面、桌宠互动、图片导出和重启后设置恢复 |
| `npm run pack` | 生成未压缩的应用目录 |
| `node tests/installer.cjs` | 在 Windows 上检查安装目录自动补全、同名目录和升级路径，不安装应用 |
| `node tests/packages.cjs` · `node tests/ui.cjs --packaged` · `node tests/portable.cjs` | 在 Windows 构建后检查两种 EXE、打包应用和免安装启动 |
| `node tests/contact.cjs` · `node tests/gait.cjs` | 用 Edge 检查拍爪落点、拖动方向和步态 |
| `node tests/closet.cjs` · `node tests/expressions.cjs` | 用 Edge 检查装扮和表情是否超出画面 |

[更多测试](tests) 包括窗口尺寸、动作和桌面命中检查。安装 Edge 和 FFmpeg 后，可用 `node scripts/demo.cjs` 生成跟随演示，加上 `--play` 或 `--wardrobe` 分别生成玩具或换装视频。脚本会覆盖 `docs/` 中对应的 MP4。

- Windows 分发时使用 Setup 或 Portable 单文件。`win-unpacked` 里的主程序依赖同目录的资源。
- macOS 本地构建默认使用临时签名。正式分发前请配置自己的 Developer ID 和公证。若证书已在钥匙串中，可设置 `PAWPAL_SIGN_MAC=1` 启用证书自动选择。详见 [构建脚本](scripts/run.cjs) 和 [打包配置](electron-builder.yml)。

</details>

## 参与贡献

欢迎通过 [Issues](https://github.com/yokelyaooooo/PawPal/issues) 分享玩法想法或报告问题。遇到动画异常时，请附上系统、屏幕缩放比例、伙伴和装扮、触发步骤以及预期表现。短录屏能帮助定位落爪和转向问题，录制前请遮住私人信息。

提交 Pull Request 前请运行 `npm test`。如果改了界面或桌面交互，也请运行 `npm run test:ui`，并附一张截图或一段动图。
