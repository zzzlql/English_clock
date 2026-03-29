# IELTS English Learning Clock Tracker

雅思英语学习打卡追踪器 - 一个基于Flask的Web应用，用于追踪英语学习进度，提供游戏化打卡功能。

## 功能特点

### 核心功能
- 📅 **每日打卡** - 记录学习进度，建立学习习惯
- 🔥 **连续打卡** - 追踪当前和最长连续打卡天数
- 📝 **错题本** - 记录和管理学习中的错误
- 📊 **学习统计** - 可视化学习数据和进度
- 🏅 **成就系统** - 解锁成就，激励学习
- 🔍 **单词查询** - 集成词典API，快速查询单词

### 优化特性
- ✨ **自动备份** - 每次数据变更自动备份（保留最近10个）
- 🚀 **数据缓存** - 5分钟缓存机制，提升响应速度
- 💬 **Toast通知** - 友好的操作反馈提示
- ⏳ **加载动画** - 优雅的加载状态指示
- 📥 **数据导出** - 导出JSON格式学习数据
- 📈 **周学习报告** - 自动生成周学习统计报告

## 技术栈

- **后端**: Flask + Flask-CORS
- **前端**: HTML5 + CSS3 + JavaScript (Vanilla)
- **数据存储**: JSON文件
- **API集成**: Youdao API, FreeDictionary API

## 快速开始

### 安装依赖

```bash
cd ielts_tracker
pip install -r requirements.txt
```

### 运行应用

**方式一：直接运行**
```bash
cd ielts_tracker
python app.py
```

**方式二：使用启动脚本**
```bash
./ielts_tracker/start.sh
```

应用将在 `http://localhost:5000` 启动

## 项目结构

```
English_clock/
├── ielts_tracker/
│   ├── app.py              # Flask主应用
│   ├── requirements.txt    # Python依赖
│   ├── start.sh           # 启动脚本
│   ├── static/
│   │   ├── css/
│   │   │   └── style.css  # 样式文件
│   │   ├── js/
│   │   │   └── app.js     # 前端逻辑
│   │   └── data/          # 数据存储目录
│   │       └── backups/   # 自动备份目录
│   └── templates/
│       └── index.html     # 主页面模板
└── README.md
```

## API端点

| 端点 | 方法 | 描述 |
|------|------|------|
| `/` | GET | 主页面 |
| `/api/data` | GET | 获取所有学习数据 |
| `/api/checkin` | POST | 记录每日打卡 |
| `/api/stats` | POST | 更新学习统计 |
| `/api/mistake` | POST | 添加错题 |
| `/api/mistakes` | GET | 获取所有错题 |
| `/api/mistake/<id>` | DELETE | 删除错题 |
| `/api/mistake/<id>/review` | POST | 标记错题已复习 |
| `/api/achievements` | GET | 获取成就列表 |
| `/api/lookup-word` | GET | 查询单词释义 |
| `/api/export` | GET | 导出学习数据 |
| `/api/report` | GET | 生成周学习报告 |

## 数据安全

- 自动备份机制，每次数据变更自动创建备份
- 备份文件保存在 `static/data/backups/`
- 自动保留最近10个备份文件
- 完善的输入验证和错误处理

## 开发说明

### 输入验证
- 统计数据更新验证
- 错题数据格式验证
- 单词查询长度限制

### 错误处理
- 完善的异常捕获
- 详细的日志记录
- 用户友好的错误提示

### 性能优化
- 前端数据缓存（5分钟）
- 减少不必要的API调用
- 优化加载动画体验

## 许可证

MIT License

## 贡献

欢迎提交Issue和Pull Request！

## 联系方式

如有问题，请提交Issue或联系作者。
