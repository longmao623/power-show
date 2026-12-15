# 潮生 · TIDAL

一束金光落入海面。涟漪之下，鲸睁开眼，带着鱼群向上游。它跃过月亮的那一刻，开场的水滴又出现在天上。

全片 36 秒，16∶9，60 帧每秒。配乐、水声和鲸鸣均由程序合成。镜头中的鲸、鱼群、海面、月亮和光点由几何模型与着色器生成。运行时无需联网获取素材。

## 播放

![鲸跃月前](TIDAL-still.jpg)

[下载 1080p 版](https://github.com/longmao623/power-show/raw/refs/heads/main/TIDAL/TIDAL-1080p.mp4) · [下载 4K 版](https://github.com/longmao623/power-show/raw/refs/heads/main/TIDAL/TIDAL-4K.mp4)

视频由 Git LFS 管理。使用 Git 克隆后，可在安装 Git LFS 的环境中运行 `git lfs pull` 获取原片。

- `TIDAL-1080p.mp4` 为 H.264 版，适合优先播放和分享。
- `TIDAL-4K.mp4` 为 3840 × 2160 的 HEVC 版，需要支持 HEVC 的播放器。
- `TIDAL-still.jpg` 是从正片第 24.65 秒截取的 4K 剧照。
- 运行 `score.py` 可生成 48 kHz 双声道原声 `review/score.wav`。

## 复现

在源码所在目录打开 PowerShell。制作环境为 Windows、Python 3.13、OpenGL 4.3、NVIDIA RTX 4060 Laptop。需要 PATH 中的 FFmpeg 与 FFprobe，编码使用 NVENC HEVC 和 libx264，转码使用 CUDA 解码。片名字体取自本机的华文宋体和 Bodoni MT，未随源码分发。如果缺少字体，在 `film.py` 的 `title()` 中修改两个字体文件名。

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe build.py
```

脚本会重建同名视频、剧照和中间文件。只预览一组镜头时，可以运行以下命令，图片保存在 `review` 目录。

```powershell
.\.venv\Scripts\python.exe film.py --width 1280 --frames 1.6 3.4 8.1 11.8 16.9 20.4 24.65 32
```

修改配乐后可运行 `build.py --use-picture` 复用画面。修改画面后可运行 `build.py --use-audio` 复用配乐。复用选项依赖上一次构建留下的中间文件。

## 镜头与代码

| 时间 | 镜头 | 对应代码 |
| --- | --- | --- |
| 0–3 秒 | 水滴、金丝与倒影 | `sea.frag`、`motes.vert` |
| 3–6 秒 | 环形水波与溅起的水冠 | `ocean()`、`layer == 2` |
| 6–10.5 秒 | 鱼群围绕鲸影回旋 | `fish.vert`、`submerged()` |
| 10.5–15 秒 | 睁眼与皮肤特写 | `whale.frag` 的 `iris()`、`wire()` |
| 15–21 秒 | 跟拍、加速上浮 | `swim.glsl`、`director.py` |
| 21–30 秒 | 破水、滞空、落水 | `director.py` 的 `q`、`motes.vert` 的 `layer == 3` |
| 30–36 秒 | 月沉与片名 | `film.py` 的 `title()`、`post.frag` |

`anatomy.py` 按横截面生成鲸的躯干、胸鳍、尾鳍和背鳍网格。`swim.glsl` 根据脊柱曲线切向调整截面朝向。每帧在不同时间与像素位置采样四次，经过多尺度辉光与色调映射后合成。`score.py` 用 80 BPM 的十二个小节组织各声部，使用滤波噪声、加法合成与卷积混响制作声音。
