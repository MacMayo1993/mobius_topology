import numpy as np

def mobius_mapping(u, v):
    """Maps (u, v) to 3D and returns mapping + partial derivatives for a Möbius strip."""
    x = (1 + 0.5 * v * np.cos(u / 2)) * np.cos(u)
    y = (1 + 0.5 * v * np.cos(u / 2)) * np.sin(u)
    z = 0.5 * v * np.sin(u / 2)
    pos = np.array([x, y, z])
    
    # Tangent vectors
    xu = -0.25 * v * np.sin(u/2) * np.cos(u) - (1 + 0.5 * v * np.cos(u/2)) * np.sin(u)
    yu = -0.25 * v * np.sin(u/2) * np.sin(u) + (1 + 0.5 * v * np.cos(u/2)) * np.cos(u)
    zu = 0.25 * v * np.cos(u/2)
    ru = np.array([xu, yu, zu])
    
    xv = 0.5 * np.cos(u/2) * np.cos(u)
    yv = 0.5 * np.cos(u/2) * np.sin(u)
    zv = 0.5 * np.sin(u/2)
    rv = np.array([xv, yv, zv])
    
    return pos, ru, rv

def cylinder_mapping(u, v):
    """Maps (u, v) to 3D and returns mapping + partial derivatives for a Cylinder."""
    pos = np.array([np.cos(u), np.sin(u), v])
    ru = np.array([-np.sin(u), np.cos(u), 0])
    rv = np.array([0, 0, 1])
    return pos, ru, rv
