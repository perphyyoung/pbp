/** 最小示例模块：纯逻辑放 src/lib 并与测试文件平铺；接入业务后可删除。 */
export function greeting(name: string): string {
  return `Hello, ${name}!`;
}
