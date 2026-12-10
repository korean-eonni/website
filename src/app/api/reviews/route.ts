import { NextResponse } from 'next/server'
import { getProductReviews, createReview, getProductRating } from '@/lib/reviewStore'

export const dynamic = 'force-dynamic'

// GET /api/reviews?product_id=xxx
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const productId = searchParams.get('product_id')

    if (!productId) {
      return NextResponse.json(
        { error: 'product_id is required' },
        { status: 400 }
      )
    }

    const [reviews, rating] = await Promise.all([
      getProductReviews(productId),
      getProductRating(productId),
    ])

    // Email автора відгуку відвідувачам не віддаємо — лише ім'я.
    const publicReviews = reviews.map((r) => {
      const rest: Partial<typeof r> = { ...r }
      delete rest.author_email
      return rest
    })

    return NextResponse.json({
      reviews: publicReviews,
      rating: rating.average,
      reviewCount: rating.count,
    })
  } catch (error: any) {
    console.error('Error fetching reviews:', error)
    return NextResponse.json(
      { error: 'Сталася помилка. Спробуйте ще раз.' },
      { status: 500 }
    )
  }
}

// POST /api/reviews - Submit a new review
export async function POST(request: Request) {
  try {
    const body = await request.json()
    
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
    const product_id = str(body?.product_id, 200)
    const author_name = str(body?.author_name, 80)
    const author_email = str(body?.author_email, 200)
    const title = str(body?.title, 150)
    const content = typeof body?.content === 'string' ? body.content.trim() : ''
    const rating = Number(body?.rating)

    if (!product_id || !author_name || !content) {
      return NextResponse.json({ error: 'Заповніть ім’я та текст відгуку' }, { status: 400 })
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'Оберіть оцінку від 1 до 5' }, { status: 400 })
    }
    if (content.length < 3) {
      return NextResponse.json({ error: 'Відгук занадто короткий' }, { status: 400 })
    }
    if (content.length > 2000) {
      return NextResponse.json({ error: 'Відгук задовгий — до 2000 символів' }, { status: 400 })
    }

    const review = await createReview({
      product_id,
      author_name,
      author_email: author_email || undefined,
      rating,
      title: title || undefined,
      content,
    })

    return NextResponse.json({
      success: true,
      message: 'Дякуємо за ваш відгук! Він з\'явиться після модерації.',
      review,
    })
  } catch (error: any) {
    console.error('Error creating review:', error)
    return NextResponse.json(
      { error: 'Сталася помилка. Спробуйте ще раз.' },
      { status: 500 }
    )
  }
}

