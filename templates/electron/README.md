# {{AppTitle}}

TODO：一句话描述项目。

## 功能

- TODO

## 数据

数据保存在本机：`%APPDATA%\{{app}}\`。卸载应用不会删除数据。

开发模式数据写在项目根 `{{dataDir}}/`。

## 使用

从 `release/{{AppTitle}} Setup x.y.z.exe` 安装后直接运行，无需额外配置。

## 开发

```bash
pnpm install
pnpm dev
```

打包安装程序：

```bash
pnpm release
```

工程约定、命令清单、日志与 e2e 说明见 [AGENTS.md](./AGENTS.md)。

## License

GPL-3.0
