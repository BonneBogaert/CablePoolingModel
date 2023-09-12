import React, { useState } from 'react';
import './Styles/style_dropdown.css';

function DropdownMenu({setIsSolverSelected}) {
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

                            setIsSolverSelected(true);
                        }} 
                        className="dropdown-option">
                        glpk
                    </div>
                    <div 
                        onClick={() => {
                            setSelectedSolver('gurobi');
                            setIsMenuOpen(false);

                            setIsSolverSelected(true);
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
