import numpy as np

def klein_bottle_mapping(u, v):
    """
    Klein bottle immersion in ℝ³ (Figure-8 immersion).
    u ∈ [0, 2π], v ∈ [0, 2π]
    """
    r = 2 + np.cos(v)
    
    x = r * np.cos(u)
    y = r * np.sin(u)
    z = np.sin(v) * np.cos(u/2)
    
    # We also track the 4th dimension for "true" Klein bottle parity
    w = np.sin(v) * np.sin(u/2)
    
    pos = np.array([x, y, z])
    
    # Tangents for (x, y, z)
    # dx/du = -r sin(u), dx/dv = -sin(v) cos(u)
    xu = -r * np.sin(u)
    yu = r * np.cos(u)
    zu = -0.5 * np.sin(v) * np.sin(u/2)
    ru = np.array([xu, yu, zu])
    
    xv = -np.sin(v) * np.cos(u)
    yv = -np.sin(v) * np.sin(u)
    zv = np.cos(v) * np.cos(u/2)
    rv = np.array([xv, yv, zv])
    
    return pos, ru, rv, w
