# 🧸 DollKit v2.0 — 3D 盲盒精品圖層搭配模組

真正皮克斯／任天堂 3D 盲盒渲染質感的網頁共用模組！**零外部相依（免 Three.js、免網路、免伺服器）**，把 `doll-kit` 資料夾放在專案旁，任何 HTML 網頁只要載入 2 行 `<script>` 即可使用。

## 檔案組成
- **`doll-assets.js`**：離線精品去背素材包，內含：
  - **22 位原裝 3D 盲盒高清去背全身公仔**（含阮建安）
  - **6 種真實 3D 盲盒去背手勢樣板**（比愛心、比讚、剪刀手、啦啦隊彩球、太鼓鼓棒、元氣握拳）
  - **6 種真實 3D 盲盒去背身材樣板**（圓滾、經典 Mii、修長纖細、寬肩運動、俏麗裙擺、寬鬆外套）
  - **22 位 3D 黏土臉孔 ＋ 22 位手繪水彩臉孔**（雙風格一鍵切換）
- **`doll-kit.js`**：零相依圖層融合與動畫引擎（單隻展示、多人跑跳遊樂場、大公仔抱牌報喜彈窗）
- **`demo.html`**：互動 3D 混搭工坊與嵌入程式碼產生器（直接雙擊開啟預覽）

---

## 快速載入與 3 種用法

```html
<script src="../doll-kit/doll-assets.js"></script>
<script src="../doll-kit/doll-kit.js"></script>
```

### 1. 放 1 隻 3D 盲盒公仔（支援 3 種模式）
```html
<div id="helper"></div>
<script>
  // 模式 A：原裝 3D 全身公仔（最精緻）
  DollKit.render('#helper', { ...DollFaces.byName('阮建安'), mode: 'full', size: 190 });

  // 模式 B：真 3D 盲盒手勢自由混搭（可自由換色相 hue，臉部膚色不受影響！）
  DollKit.render('#helper', {
    ...DollFaces.byName('阮建安'),
    mode: 'gesture',       // 'gesture' | 'body' | 'full'
    gesture: 'thumbs_up',  // heart_pose | thumbs_up | peace_v | cheer_wave | taiko_beat | hero_fist
    faceStyle: '3d',       // '3d'（黏土臉）| 'watercolor'（水彩臉）
    hue: 55,               // 0~360 自由換衣服色系
    size: 190
  });
</script>
```

### 2. 一行掛載 3D 盲盒多人跑跳遊樂場
```html
<div id="stage"></div>
<script>
  const pg = DollKit.mountPlayground('#stage', DollFaces.ALL, {
    mode: 'full', // 也可設 'gesture' 或 'body'
    height: 205,
    dollSize: 118
  });
  pg.setMode('celebrate'); // 'idle' | 'gogo' | 'tension' | 'celebrate'
  pg.sayRandom('答對了！超級棒！🌟', 2600, true);
</script>
```

### 3. 一行呼叫「3D 大公仔抱牌子報喜彈窗」
```js
DollKit.showHeroBanner(DollFaces.random(1), {
  cheerText: '恭喜過關！🎉',
  badge: '🏆 挑戰成功',
  title: '滿分 100 分！',
  duration: 4200
});
```
