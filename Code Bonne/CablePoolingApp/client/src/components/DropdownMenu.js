import React, { useState } from 'react';
import '../styles/style_dropdown.css';

function DropdownMenu({setSolver}) {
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

                            setSolver("glpk");
                        }} 
                        className="dropdown-option">
                        glpk
                    </div>
                    <div 
                        onClick={() => {
                            setSelectedSolver('gurobi');
                            setIsMenuOpen(false);

                            setSolver("gurobi");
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
