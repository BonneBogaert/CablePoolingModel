import os
from Computation import Computation
from GUI import GUI

#Questions
#min_soc 0 - 112, why not 4 - 116?

class Main:
    def __init__(self):
        #TODO: change local path to global path XXX
        os.environ['GRB_LICENSE_FILE'] = 'gurobi.lic'
        
        GUI(Computation())        

if __name__ == "__main__":
    main_app = Main()