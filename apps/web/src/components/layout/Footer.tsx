import React from 'react';
import Link from 'next/link';
import BrandMark from '@/components/layout/BrandMark';

const Footer = () => {
    return (
        <footer className="site-footer">
            <div className="container">
                <div className="footer-grid">
                    {/* <!-- Branding --> */}
                    <div className="footer__brand">
                        <Link href="/" className="brand">
                            <span className="brand__mark">
                                <BrandMark />
                            </span>
                            <span className="brand__text">
                                <span className="brand__name">The Infotik</span>
                                <span className="brand__tagline">Your source of information</span>
                            </span>
                        </Link>
                        <p className="footer__about">Headlines from Bangladesh and around the world — business,
                            technology, lifestyle and opinion, reported daily.</p>
                    </div>

                    {/* <!-- Quick links --> */}
                    <nav className="footer__col" aria-labelledby="footer-links-title">
                        <h2 className="footer__title" id="footer-links-title">Quick Links</h2>
                        <ul className="footer__list">
                            <li><Link href="/">Home</Link></li>
                            <li><Link href="/latest/">Latest News</Link></li>
                            <li><Link href="/featured/">Featured Stories</Link></li>
                            <li><Link href="/editorial-policy">Editorial Policy</Link></li>
                            <li><Link href="/fact-checking-policy">Fact-Checking Policy</Link></li>
                            <li><Link href="/corrections-policy">Corrections Policy</Link></li>
                            <li><Link href="/privacy/">Privacy Policy</Link></li>
                            <li><Link href="/terms/">Terms of Service</Link></li>
                            <li><Link href="/rss.xml">RSS Feed</Link></li>
                        </ul>
                    </nav>

                    {/* <!-- Follow us --> */}
                    <div className="footer__col">
                        <h2 className="footer__title" id="footer-follow-title">Follow Us</h2>
                        <ul className="social-list" aria-labelledby="footer-follow-title">
                            <li>
                                <a className="social-link" href="https://facebook.com" aria-label="The Infotik on Facebook" target="_blank" rel="noopener noreferrer">
                                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                        <use href="#icon-facebook" />
                                    </svg>
                                </a>
                            </li>
                            <li>
                                <a className="social-link" href="https://x.com" aria-label="The Infotik on X" target="_blank" rel="noopener noreferrer">
                                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                        <use href="#icon-x" />
                                    </svg>
                                </a>
                            </li>
                            <li>
                                <a className="social-link" href="https://instagram.com" aria-label="The Infotik on Instagram" target="_blank" rel="noopener noreferrer">
                                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                        <use href="#icon-instagram" />
                                    </svg>
                                </a>
                            </li>
                            <li>
                                <a className="social-link" href="https://youtube.com" aria-label="The Infotik on YouTube" target="_blank" rel="noopener noreferrer">
                                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                        <use href="#icon-youtube" />
                                    </svg>
                                </a>
                            </li>
                        </ul>
                    </div>

                    {/* <!-- Contact --> */}
                    <div className="footer__col">
                        <h2 className="footer__title" id="footer-contact-title">Contact</h2>
                        <address className="footer__contact">
                            <p>14 Dhanmondi Avenue<br />Dhaka 1209, Bangladesh</p>
                            <p><a href="mailto:news@theinfotik.example">news@theinfotik.example</a></p>
                            <p><a href="tel:+880210000000">+880 2 1000 0000</a></p>
                        </address>
                    </div>
                </div>

                <div className="footer-bottom">
                    <p>&copy; 2026 The Infotik. All rights reserved.</p>
                </div>
            </div>
        </footer>
    );
};

export default Footer;