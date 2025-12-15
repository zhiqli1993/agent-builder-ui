import axios, { type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from 'axios'

// API基础配置
// 开发环境使用vite代理，生产环境使用实际地址
const BASE_URL = import.meta.env.DEV ? '' : 'http://localhost:8000'

// 创建axios实例
const apiClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
})

// 请求拦截器
apiClient.interceptors.request.use(
  (config) => {
    // 可以在这里添加token等认证信息
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    // 调试：打印请求信息
    console.log('🚀 发送请求:', config.method?.toUpperCase(), config.url, config.data)
    return config
  },
  (error) => {
    console.error('❌ 请求拦截器错误:', error)
    return Promise.reject(error)
  }
)

// 响应拦截器
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    console.log('✅ 收到响应:', response.config.method?.toUpperCase(), response.config.url, response.status)
    return response.data
  },
  (error) => {
    // 调试：打印错误信息
    console.error('❌ 请求错误:', {
      message: error.message,
      code: error.code,
      response: error.response ? {
        status: error.response.status,
        data: error.response.data
      } : null,
      request: error.request ? '请求已发送但无响应' : null
    })
    
    // 统一错误处理
    let errorMessage = '请求失败'
    
    if (error.response) {
      const { status, data } = error.response
      switch (status) {
        case 401:
          errorMessage = '未授权，请重新登录'
          console.error('未授权，请重新登录')
          break
        case 403:
          errorMessage = '拒绝访问'
          console.error('拒绝访问')
          break
        case 404:
          errorMessage = '请求的资源不存在'
          console.error('请求的资源不存在')
          break
        case 500:
          errorMessage = '服务器错误'
          console.error('服务器错误')
          break
        default:
          errorMessage = data?.message || `请求失败 (${status})`
          console.error(data?.message || '请求失败')
      }
    } else if (error.request) {
      // 处理超时错误
      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout') || error.message?.includes('exceeded')) {
        errorMessage = '请求超时，请检查网络连接或稍后重试'
        console.error('请求超时', error.code, error.message)
      } else {
        errorMessage = '网络错误，请检查网络连接'
        console.error('网络错误，请检查网络连接', error.code, error.message)
      }
    } else {
      errorMessage = error.message || '请求失败'
      console.error('请求错误', error.message)
    }
    
    // 将错误信息附加到error对象上，方便组件使用
    const enhancedError = error as any
    enhancedError.userMessage = errorMessage
    return Promise.reject(enhancedError)
  }
)

// 通用请求方法
export const request = {
  get<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return apiClient.get(url, config)
  },
  
  post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return apiClient.post(url, data, config)
  },
  
  put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return apiClient.put(url, data, config)
  },
  
  patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return apiClient.patch(url, data, config)
  },
  
  delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return apiClient.delete(url, config)
  }
}

export default apiClient

