import React from 'react';
import logo from '../assets/AAD_Large_Logo.svg';
import '../App.css';

export default function Home() {
	return (
		<div className="Home">
            <div className="logo-container" style={{ backgroundColor: '#1271ff' }}>
                <img src={logo} alt="logo" />
            </div>
		</div>
	);
}