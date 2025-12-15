import pako from 'pako'

/**
 * 压缩流程数据（节点和边）
 */
export function compressFlowData(data: { nodes: any[]; edges: any[] }): string {
  try {
    const jsonString = JSON.stringify(data)
    const compressed = pako.deflate(jsonString, { to: 'string' })
    const base64 = btoa(String.fromCharCode(...compressed))
    return base64
  } catch (error) {
    console.error('压缩数据失败:', error)
    throw new Error('压缩数据失败')
  }
}

/**
 * 解压流程数据
 */
export function decompressFlowData(compressedData: string): { nodes: any[]; edges: any[] } {
  try {
    const binaryString = atob(compressedData)
    const bytes = Uint8Array.from(binaryString, (c) => c.charCodeAt(0))
    const decompressed = pako.inflate(bytes, { to: 'string' })
    return JSON.parse(decompressed)
  } catch (error) {
    console.error('解压数据失败:', error)
    throw new Error('解压数据失败')
  }
}

