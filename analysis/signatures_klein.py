import numpy as np
from core.klein_bottle import klein_bottle_mapping

def extract_signatures_klein(sol):
    """Extracts topological signatures for a trajectory on a Klein Bottle."""
    u_vals = sol.y[0]
    v_vals = sol.y[1]
    t_vals = sol.t
    
    coords_3d = []
    frames = []
    w_vals = []
    w1_vals = []
    
    for u, v in zip(u_vals, v_vals):
        pos, ru, rv, w = klein_bottle_mapping(u, v)
        ru_n = ru / np.linalg.norm(ru)
        rv_n = rv / np.linalg.norm(rv)
        normal = np.cross(ru, rv)
        normal_n = normal / np.linalg.norm(normal)
        
        coords_3d.append(pos)
        frames.append((ru_n, rv_n, normal_n))
        w_vals.append(w)
        
        # Robust Parity for Figure-8 Klein Bottle:
        # The twist is in the (ru, rv) basis rotation.
        # We can track the sign of the mapping's 'u/2' component
        # Alternatively, use the sign of the normal's dot product with a 'reference' 
        # that flips with the surface side. 
        # On the Figure-8, the parity flips when u crosses 2pi, 6pi...
        w1 = 1 if np.cos(u/2) < 0 else 0
        w1_vals.append(w1)
        
    coords_3d = np.array(coords_3d).T
    
    return {
        't': t_vals,
        'u': u_vals,
        'v': v_vals,
        'coords_3d': coords_3d,
        'frames': frames,
        'w1': np.array(w1_vals),
        'w_dim': np.array(w_vals)
    }
