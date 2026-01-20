import numpy as np
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from mobius_flow import run_simulation, mobius_mapping

def test_multi_loop_parity():
    print("Running Multi-Loop Parity Test (6 loops)...")
    # 6 loops = 12 pi
    res = run_simulation(mobius_mapping, drift_type='constant', t_max=12*np.pi, save_data=False)
    
    u_vals = res['u']
    w1_vals = res['w1']
    
    # Check parity at peaks of the twist
    # u = 0: cos(0) = 1 -> w1 = 0
    # u = 2pi: cos(pi) = -1 -> w1 = 1
    # u = 4pi: cos(2pi) = 1 -> w1 = 0
    # u = 6pi: cos(3pi) = -1 -> w1 = 1
    check_points = [0.0, 2.0*np.pi, 4.0*np.pi, 6.0*np.pi, 8.0*np.pi, 10.0*np.pi]
    expected_parities = [0, 1, 0, 1, 0, 1]
    
    success = True
    for cp, exp in zip(check_points, expected_parities):
        # find index closest to cp
        idx = np.argmin(np.abs(u_vals - cp))
        actual = w1_vals[idx]
        print(f"Loop at u ~ {cp/np.pi:.0f}pi: Expected Parity {exp}, Actual {actual}")
        if actual != exp:
            success = False
            
    if success:
        print("SUCCESS: Parity toggles correctly over 6 loops.")
    else:
        print("FAILURE: Parity toggle mismatch.")

if __name__ == "__main__":
    test_multi_loop_parity()
