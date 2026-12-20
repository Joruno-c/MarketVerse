// Descriptive bands only. Do not infer the presence of a trade from missing volume.
export function volumeBand(value?: number) {
  if (value === undefined || !Number.isFinite(value) || value < 0) return '样本不足'
  if (value < 0.5) return '非常冷清'
  if (value < 1) return '较为安静'
  if (value < 2) return '正常活跃'
  if (value < 3) return '明显活跃'
  if (value < 5) return '高度活跃'
  return '异常活跃'
}
