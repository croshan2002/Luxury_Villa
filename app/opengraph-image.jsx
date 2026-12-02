import { ImageResponse } from 'next/og'
import { VILLA } from '@/lib/content'

export const alt = `${VILLA.name}: beach villa for sale on ECR, Chennai`
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'linear-gradient(180deg, #f2c48a 0%, #e9a979 30%, #5b8fa3 62%, #1f6f8b 63%, #17576d 100%)', color: '#ffffff', fontFamily: 'Georgia, serif' }}>
        <div style={{ fontSize: 32, display: 'flex' }}>East Coast Road, Chennai</div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 110, lineHeight: 1 }}>Villa Neela</div>
          <div style={{ fontSize: 34, marginTop: 18, fontFamily: 'Arial, sans-serif' }}>4 bedrooms, 5,400 sq ft, 80 m from the sea. ₹8.75 crore.</div>
        </div>
      </div>
    ),
    size
  )
}
