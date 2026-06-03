# LED Matrix Animation Library

一个纯前端的 LED 矩阵动效库，包含 36 种程序化动画效果，支持悬浮预览与 Lottie 格式导出。

![LED Matrix Animation Preview](led-matrix.jpg)

## 功能特性

- **36 种动效**：涵盖波浪、螺旋、扫描、箭头、涟漪、噪点等多种类型
- **悬浮预览**：鼠标悬浮在动画卡片上时播放动效，移开后暂停
- **Lottie 导出**：每个动效可一键导出为 Lottie JSON 文件，自动根据动效周期匹配帧数
- **主题色**：支持单色 / 渐变色模式，提供 6 种预设颜色
- **明暗主题**：Dark / Light 模式切换
- **网格尺寸**：3×3 / 5×5 可选
- **形状切换**：方形 / 圆形 cell

## 动效列表

| # | Key | 名称 |
|---|-----|------|
| 1 | waveLR | Wave LR (左右波动) |
| 2 | waveTB | Wave TB (上下波动) |
| 3 | diagonal | Diagonal (对角波动) |
| 4 | spiral | Spiral (螺旋) |
| 5 | checkerboard | Checkerboard (棋盘格) |
| 6 | rain | Rain (下雨) |
| 7 | hdr | HDR (高动态范围) |
| 8 | centerExpand | Center Expand (中心扩散) |
| 9 | implode | Implode (向内收缩) |
| 10 | xPulse | X Pulse (X 脉冲) |
| 11 | fan | Fan (风扇旋转) |
| 12 | zip | Zip (快速穿梭) |
| 13 | cornerShoot | Corner Shoot (角落发射) |
| 14 | waterfall | Waterfall (瀑布) |
| 15 | topScan | Top Scan (顶部扫描) |
| 16 | outerRing | Outer Ring (外圈旋转) |
| 17 | centerPulse | Center Pulse (中心脉冲) |
| 18 | crossBlink | Cross Blink (十字闪烁) |
| 19 | cornersCycle | Corners Cycle (四角循环) |
| 20 | xBlink | X Blink (X 闪烁) |
| 21 | biDirect | Bi-Direct (双向扫描) |
| 22 | quincunx | Quincunx (五点阵) |
| 23 | loadingBar | Loading Bar (加载条) |
| 24 | target | Target (瞄准) |
| 25 | defaultScan | Default Scan (默认扫描) |
| 26 | fastScan | Fast Scan (快速扫描) |
| 27 | rotatingCircle | Rotating Circle (旋转圆环) |
| 28 | fillUp | Fill Up (填充) |
| 29 | ripple | Ripple (涟漪) |
| 30 | arrowRight | Arrow Right (右箭头) |
| 31 | arrowLeft | Arrow Left (左箭头) |
| 32 | arrowDown | Arrow Down (下箭头) |
| 33 | arrowUp | Arrow Up (上箭头) |
| 34 | randomNoise | Random Noise (随机噪点) |
| 35 | blink | Blink (闪烁) |
| 36 | xoCustom | X/O Custom (X/O 切换) |

## 使用方式

直接在浏览器中打开 `index.html` 即可，无需构建工具或服务端。

### 控制面板（左侧）

- **Theme Color**：选择主题色，支持 Solid（单色）和 Gradient（渐变）模式
- **Theme Mode**：Dark / Light 主题切换
- **Grid Size**：3×3 或 5×5 矩阵
- **Cell Shape**：Square（方形）或 Circle（圆形）

### Lottie 导出

点击每个动效卡片下方的 **⬇ Lottie** 按钮，即可下载对应的 Lottie JSON 文件。

导出特性：
- 自动计算每个动效的完整周期，帧数精确匹配
- 采样率 30fps，与原始 60fps 动画保持视觉一致
- 支持当前选中的颜色、渐变模式、网格尺寸、形状
- 包含 Drop Shadow 光晕效果
- 导出文件命名格式：`{effectKey}_{cols}x{rows}.json`

## 技术架构

每个动效定义为一个纯函数 `fn(x, y, t) → brightness`：
- `x`, `y`：cell 在网格中的坐标
- `t`：时间 tick（每帧 +1）
- 返回值：0~1 的亮度值

Lottie 导出流程：
1. 根据动效的时间系数计算完整周期（sin 类 = `2π/speed`，floor/mod 类 = `N/speed`）
2. 以 2 ticks 为间隔采样每个 cell 的亮度
3. 将亮度转换为 fill color + opacity 关键帧
4. 生成 Drop Shadow 效果模拟光晕
5. 组装为标准 Lottie JSON 并触发下载

## 文件结构

```
led-matrix/
├── index.html           # 页面入口
├── style.css            # 样式（含 dark/light 主题）
├── script.js            # 动效定义、渲染引擎、交互逻辑
├── lottie-exporter.js   # Lottie 转换模块（采样 + JSON 生成）
└── README.md            # 本文档
```
