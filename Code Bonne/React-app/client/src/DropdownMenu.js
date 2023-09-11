import React, { useState } from 'react';
import './dropdown_style.css';

function DropdownMenu() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [selectedSolver, setSelectedSolver] = useState('Choose Solver');

    return (
        <div className="dropdown-menu">
            <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="dropdown-button">
                {selectedSolver}
            </button>
            
            {isMenuOpen && (
                <div className="dropdown-options">
                    <div 
                        onClick={() => {
                            setSelectedSolver('glpk');
                            setIsMenuOpen(false);
                        }} 
                        className="dropdown-option">
                        glpk
                    </div>
                    <div 
                        onClick={() => {
                            setSelectedSolver('gurobi');
                            setIsMenuOpen(false);
                        }} 
                        className="dropdown-option">
                        gurobi
                    </div>
                </div>
            )}
        </div>
    );
}

export default DropdownMenu;
