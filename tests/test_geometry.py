import numpy as np
import sys
import os

# Add parent dir to path to import mobius_flow
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from mobius_flow import mobius_mapping, cylinder_mapping

def test_orthogonality():
    print("Testing Orthogonality of Tangent Vectors...")
    u_vals = np.linspace(0, 4*np.pi, 20)
    v_vals = np.linspace(-0.5, 0.5, 5)
    
    for u in u_vals:
        for v in v_vals:
            pos, ru, rv = mobius_mapping(u, v)
            dot = np.dot(ru, rv)
            mag_u = np.linalg.norm(ru)
            mag_v = np.linalg.norm(rv)
            # Normalize dot product to check orthogonality
            cos_sim = dot / (mag_u * mag_v)
            if abs(cos_sim) > 1e-10:
                print(f"Warning: Non-orthogonal at u={u:.2f}, v={v:.2f}, cos_sim={cos_sim:.2e}")
            
            # Check normal
            normal = np.cross(ru, rv)
            if np.linalg.norm(normal) < 1e-10:
                print(f"Error: Zero normal at u={u:.2f}, v={v:.2f}")

def test_flip_at_2pi():
    print("\nTesting Normal Flip at 2pi for Möbius Strip...")
    pos0, ru0, rv0 = mobius_mapping(0, 0.2)
    pos2pi, ru2pi, rv2pi = mobius_mapping(2*np.pi, 0.2)
    
    n0 = np.cross(ru0, rv0)
    n0 /= np.linalg.norm(n0)
    
    n2pi = np.cross(ru2pi, rv2pi)
    n2pi /= np.linalg.norm(n2pi)
    
    print(f"Initial Normal at u=0: {n0}")
    print(f"Normal at u=2pi:      {n2pi}")
    print(f"Dot Product: {np.dot(n0, n2pi):.4f}")
    
    if np.dot(n0, n2pi) < -0.9:
        print("SUCCESS: Normal vector flipped as expected.")
    else:
        print("FAILURE: Normal vector did not flip correctly.")

if __name__ == "__main__":
    test_orthogonality()
    test_flip_at_2pi()
