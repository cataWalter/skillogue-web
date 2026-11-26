import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import Home from '../src/app/page'

describe('Home', () => {
  it('renders a heading', () => {
    render(<Home />)

    const heading = screen.getByRole('heading', { level: 1 })
    screen.getByRole('link', { name: /create free profile/i })

    expect(heading).toBeInTheDocument()
    expect(heading).toHaveTextContent('Meet new friends through shared passions')
  })

  it('renders the hero CTA links', () => {
    render(<Home />)

    const signupLink = screen.getByRole('link', { name: /create free profile/i })
    expect(signupLink).toHaveAttribute('href', '/signup')

    const faqLink = screen.getByRole('link', { name: /faq/i })
    expect(faqLink).toHaveAttribute('href', '/faq')

    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login')
  })

  it('explains the path from passions to conversations', () => {
    render(<Home />)

    expect(screen.getByRole('heading', { name: /how it works/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /build your passion profile/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /find people with something in common/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /start a conversation/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /more to talk about from the start/i })).toBeInTheDocument()
  })
})
