
import { useState } from 'react'
import { Link } from 'react-router-dom'
import '../App.css'

const categories = [
  { name: 'Technical', icon: '⌘', description: 'Coding, technology and innovation' },
  { name: 'Cultural', icon: '♫', description: 'Music, dance and celebrations' },
  { name: 'Sports', icon: '⚽', description: 'Sports and athletic competitions' },
  { name: 'Management', icon: '◈', description: 'Business, quizzes and leadership' },
  { name: 'Workshops', icon: '✳', description: 'Learn new skills and explore' },
  { name: 'Other', icon: '✦', description: 'Everything happening on campus' },
]

function Home() {
  const [search, setSearch] = useState('')

  return (
    <div className="app">
      <header className="navbar">
        <a href="#" className="brand">
          <span className="brand-icon">C</span>
          <span>campus<span className="brand-light">events</span></span>
        </a>

        <nav className="nav-links">
          <a href="#home">Home</a>
          <a href="#events">Explore Events</a>
          <a href="#categories">Categories</a>
          <a href="#about">About</a>
        </nav>

        <div className="nav-actions">
          <Link to="/login" className="login-link">
            Student Login
          </Link>

          <Link to="/signup" className="nav-button">
            Get Started ↗
          </Link>
        </div>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-content">
            <div className="eyebrow">
              <span className="live-dot"></span>
              YOUR CAMPUS. YOUR MOMENTS.
            </div>

            <h1>
              Discover what's
              <br />
              happening <span>on campus.</span>
            </h1>

            <p className="hero-description">
              One place for every college event. Discover opportunities,
              connect with people, and make your campus life unforgettable.
            </p>

            <div className="hero-actions">
              <a href="#events" className="primary-button">
                Explore Events <span>↗</span>
              </a>
              <a href="#about" className="secondary-button">
                Discover more ↓
              </a>
            </div>

            <div className="hero-note">
              <span className="note-line"></span>
              BUILT FOR CAMPUS LIFE
            </div>
          </div>

          <div className="hero-visual">
            <div className="visual-card visual-card-main">
              <div className="visual-top">
                <span className="visual-label">CAMPUS LIFE</span>
                <span className="visual-star">✳</span>
              </div>

              <div className="visual-art">
                <div className="art-circle circle-one"></div>
                <div className="art-circle circle-two"></div>
                <div className="art-orbit"></div>
                <div className="art-center">C.</div>
                <span className="art-word">CREATE.</span>
                <span className="art-word art-word-bottom">CONNECT.</span>
              </div>

              <div className="visual-bottom">
                <span>MAKE EVERY MOMENT COUNT.</span>
                <span>01 / 04</span>
              </div>
            </div>

            <div className="floating-tag tag-top">
              <span>✦</span> Discover more
            </div>

            <div className="floating-tag tag-bottom">
              <span className="tag-dot"></span> Your campus, one platform
            </div>

            <div className="hero-decoration">✳</div>
          </div>
        </section>

        <section className="trust-strip">
          <span>ONE CAMPUS</span>
          <span className="strip-divider"></span>
          <span>ENDLESS OPPORTUNITIES</span>
          <span className="strip-divider"></span>
          <span>COUNTLESS MEMORIES</span>
        </section>

        <section className="categories-section" id="categories">
          <div className="section-heading">
            <div>
              <span className="section-kicker">FIND YOUR INTEREST</span>
              <h2>Explore by <span>category.</span></h2>
            </div>

            <p>
              From technology to culture, find the experiences that excite you.
            </p>
          </div>

          <div className="category-grid">
            {categories.map((category) => (
              <a
                href="#events"
                className="category-card"
                key={category.name}
              >
                <span className="category-icon">{category.icon}</span>
                <span className="category-name">{category.name}</span>
                <span className="category-description">
                  {category.description}
                </span>
                <span className="category-arrow">↗</span>
              </a>
            ))}
          </div>
        </section>

        <section className="events-section" id="events">
          <div className="section-heading">
            <div>
              <span className="section-kicker">DON'T MISS OUT</span>
              <h2>Upcoming <span>events.</span></h2>
            </div>

            <p>Discover what's next in your college community.</p>
          </div>

          <div className="event-search">
            <span>⌕</span>

            <input
              type="search"
              placeholder="Search events..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="empty-events">
            <div className="empty-icon">✳</div>
            <h3>No events published yet</h3>

            <p>
              {search
                ? `There are currently no published events matching "${search}".`
                : 'New events will appear here once they are approved and published by your college.'}
            </p>

            <span className="empty-status">
              <span className="live-dot"></span>
              WAITING FOR THE FIRST EVENT
            </span>
          </div>
        </section>

        <section className="about-section" id="about">
          <div className="about-mark">C.</div>

          <div>
            <span className="section-kicker">MORE THAN JUST EVENTS</span>
            <h2>Make your campus life <span>count.</span></h2>

            <p>
              CampusEvents brings students, event organizers and faculty
              together through one organized platform for campus activities.
            </p>
          </div>

          <a href="#home" className="about-link">
            Back to top ↑
          </a>
        </section>
      </main>

      <footer className="footer" id="student-access">
        <a href="#" className="brand footer-brand">
          <span className="brand-icon">C</span>
          <span>campus<span className="brand-light">events</span></span>
        </a>

        <p>Made for campus life.</p>
        <span>© {new Date().getFullYear()} CampusEvents</span>
      </footer>
    </div>
  )
}

export default Home
