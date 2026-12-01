# Drizzle Solid 插入 URI 数组时把引用写成字面量

## 复现条件

在隔离的 models 工作树使用本机已安装的 `@undefineds.co/drizzle-solid`。声明一个 URI 数组列 `uri('hasModel').predicate(UDFS.hasModel).array().link('aiModel')`，值为两个现有模型的完整 IRI。调用 `database.insert(resource).values(row).toSPARQL()` 即可复现，数据库使用禁止联网的测试 fetch。

## 预期和实测

- 预期同一主语产生两个 `hasModel` 三元组。每个宾语都是对应模型的 NamedNode。
- 实测只有一个 `hasModel` 三元组，宾语是包含两个转义字符串的字面量。同一条语句的标量 URI 列 `connectionRef` 正常写为 NamedNode。
- 新增一条连接的选择时若使用这条 INSERT，读取者看到的 RDF 类型与共享模型声明不同，无法按精确 IRI 回读。

复现已固定在本次工作树的隔离脚本与输出。连接模型选择使用标量 URI 关系来验证标准写入。既有供应商 `hasModel` 的读写契约仍需保留，URI 数组 INSERT 问题由 ORM 单独修复和回归。
