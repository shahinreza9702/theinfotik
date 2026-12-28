import React from 'react';
import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import BrandMark from '@/components/layout/BrandMark';

const Header = () => {
    return (
        <>
            <header className="site-header">
                <div className="container site-header__inner">
                    <Link href="/" className="brand" aria-label="The Infotik home">
                        <span className="brand__mark">
                            <BrandMark />
                        </span>
                        <span className="brand__text">
                            <span className="brand__name">The Infotik</span>
                            <span className="brand__tagline">
                                Your source of information
                            </span>
                        </span>
                    </Link>
                </div>
            </header>
            <Navbar />
        </>
    );
};

export default Header;
