Urban Heat Risk Classification & Analysis for Hyderabad (GEOTA)
Project Overview
This project provides a comprehensive geospatial study of the Greater Hyderabad Municipal Corporation (GHMC) to classify, map, and interpret urban heat risk across 150 wards. By leveraging Landsat 8 OLI imagery, multi-layer spatial analysis, and K-Means Machine Learning, the study identifies critical thermal patterns and public health vulnerabilities caused by urban warming.


Key Findings
Severe Urban Warming: Approximately 65% of the GHMC area falls into "High" or "Very High" heat risk categories.

Extreme Temperatures: The mean Land Surface Temperature (LST) was recorded at 42.99°C, with a peak maximum of 53.81°C.

North-South Gradient: Zonal statistics reveal a dramatic 10°C thermal gradient between the cooler northern lake-adjacent zones (~35.2°C) and the dense southern urban core (~45.4°C).

Scientific Validation: An unsupervised K-Means ML clustering (k=5) independently validated the manual threshold classification, proving the results reflect real-world thermal patterns.


Study Area & Datasets
Geographic Extent: GHMC boundary (17.2 
∘
 N−17.6 
∘
 N, 78.2 
∘
 E−78.7 
∘
 E), covering ~650 sq km on the Deccan Plateau.

Primary Data Source: Landsat 8 OLI imagery acquired on May 27, 2023, representing peak summer thermal signals.


Data Layers:

Raster: SRTM DEM (Slope), ESA WorldCover (LULC), WorldPop, GHSL Impervious surfaces, and calculated indices (NDVI, NDBI, MNDWI, LST).

Vector: GHMC administrative boundaries, ward grids, roads, water bodies, parks, and hospital locations.

Methodology & Technology Stack
Technology Stack

GIS Software: QGIS 3.44.7 (Solothurn).

Programming: Python 3.12 (NumPy for custom K-Means implementation).


Tools: GDAL (for polygonization and clipping) and Raster Calculator.


Processing Pipeline

Standardization: All layers reprojected to EPSG:32644.

Index Calculation:

NDVI: (B5−B4)/(B5+B4).

LST: B10×0.00341802+149−273.1.

Vector Analysis: * Cooling Buffers: 500m buffers created around 45+ lakes and the Musi River to identify cooling corridors.

Healthcare Gaps: Subtraction analysis between hospital service areas (500m buffers) and "Very High Risk" zones.

Machine Learning: Customized NumPy K-Means clustering (k=5) used for data-driven validation.


Vulnerability Insights
Healthcare Gaps: Large portions of extreme heat zones lack a hospital within 500m, creating a critical public health risk.

Road Corridors: Central road networks are engulfed in extreme heat, exposing pedestrians and cyclists to severe thermal stress.

Industrial Risk: High-heat zones overlap significantly with eastern industrial parcels, compounding occupational heat stress.

Future Work
Historical Tracking: Analyzing past satellite data to measure the expansion of the Urban Heat Island (UHI).

Predictive Modeling: Utilizing supervised algorithms like Random Forest to forecast risks of future developments.

Interactive Dashboard: Developing a live web map using Leaflet.js for urban planners.
