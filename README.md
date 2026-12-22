# 📖 28考研 · 每日执行（网页版小程序）

把你的《28考研每日执行表》做成了一个**可部署在 GitHub Pages 的纯前端小程序**，手机浏览器打开即用，可“添加到主屏幕”当 App 用。

## ✨ 功能

**今日页**
- 显示当天日期、星期、阶段、周次、里程碑标签
- 四科任务（数一 / 408 / 英语 / 政治）分卡片展示，点击方框勾选完成
- 顶部环形进度显示今日完成度
- **结算今日任务**：未勾选的任务自动顺延到下一天（带“顺延”标记）
- 点右上角 📅 打开日历，可跳转到任意日期查看/打卡当日任务；日历上的橙点=里程碑，绿点=当天已完成

**我的页**
- 距 2027-12-19 初试倒计时（大数字）+ 备考旅程进度条
- 累计完成任务、总完成率、连续打卡天数、已结算天数
- 总体进度条 + 四科完成分布
- 关键里程碑时间轴
- 进度导出 / 导入 / 清空（数据存在浏览器 localStorage）

## 🚀 部署到 GitHub Pages（3 步）

1. 在 GitHub 新建一个仓库（如 `kaoyan28`），把本目录所有文件上传上去：
   ```bash
   git init && git add . && git commit -m "init"
   git remote add origin https://github.com/你的用户名/kaoyan28.git
   git push -u origin main
   ```
2. 仓库 → **Settings → Pages** → Build and deployment：
   - Source 选 **Deploy from a branch**
   - Branch 选 `main`，目录选 `/ (root)`，保存
3. 等约 1 分钟，访问 `https://你的用户名.github.io/kaoyan28/` 即可。

> 也可以用下面自带的 GitHub Actions 工作流自动部署：Settings → Pages → Source 改成 **GitHub Actions**，推送后自动发布。

## 📁 文件结构

```
index.html        页面结构
styles.css        样式（移动优先，简洁美观）
app.js            逻辑（任务解析/打卡/结算顺延/统计/日历）
data/days.json    362天计划数据（由Excel转换）
manifest.webmanifest  主屏安装配置
.nojekyll         让GitHub Pages正确处理json等文件
```

## 📝 更新计划数据

如果以后要改任务，只需替换 `data/days.json`（数组，每项字段：
`date, month, week, phase, weekday, math, cs, eng, pol, milestone`），无需改代码。

## 💡 说明
- 进度保存在**本设备浏览器本地**（localStorage），换设备/清缓存需用“导出/导入”迁移。
- “顺延”逻辑：结算时把未完成项追加到次日顶部，标记橙色“顺延”标签。
- 倒计时目标默认 2027-12-19（初试次日），初试日 2027-12-18，可在 `app.js` 顶部 `COUNTDOWN_TARGET` 修改。
