import os
from Computation import Computation
from GUI import GUI

class Main:
    def __init__(self):
        print
        #TODO: change local path to global path XXX
        os.environ['GRB_LICENSE_FILE'] = 'gurobi.lic'
        
        computation = Computation()
        self.gui = GUI(computation)

if __name__ == "__main__":
    main_app = Main()