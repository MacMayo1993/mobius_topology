import numpy as np
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from core.klein_bottle import klein_bottle_mapping

def debug_klein_normal():
    print("Inspecting Klein Bottle Normals at v=1.0...")
    u_vals = [0, np.pi, 2*np.pi, 3*np.pi, 4*np.pi]
    v = 1.0
    
    normals = []
    for u in u_vals:
        pos, ru, rv, w = klein_bottle_mapping(u, v)
        n = np.cross(ru, rv)
        n /= np.linalg.norm(n)
        normals.append(n)
        print(f"u={u/np.pi:.1f}pi: Normal={n}, Dot with n0={np.dot(normals[0], n):.4f}")

if __name__ == "__main__":
    debug_klein_normal()
