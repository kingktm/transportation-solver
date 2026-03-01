function generateTable() {
    const rows = parseInt(document.getElementById('rows').value);
    const cols = parseInt(document.getElementById('cols').value);
    const container = document.getElementById('main-display-container');

    if (isNaN(rows) || isNaN(cols)) return;

    let html = `<table>
        <tr>
            <th colspan="2" rowspan="2" class="label-cell">Destination &rarr;<br>Origins &darr;</th>
            <th colspan="${cols}" class="label-cell">Warehouse</th>
            <th rowspan="2" class="label-cell">Supply</th>
        </tr>
        <tr>`;
    
    for (let j = 0; j < cols; j++) html += `<th class="label-cell">${String.fromCharCode(80 + j)}</th>`;
    html += `</tr>`;

    for (let i = 0; i < rows; i++) {
        html += `<tr><td colspan="2" class="label-cell">Factory ${String.fromCharCode(65 + i)}</td>`;
        for (let j = 0; j < cols; j++) {
            html += `<td><input type="number" class="cell-input" data-id="c-${i}-${j}" oninput="saveData()" style="width:100%; border:none; text-align:center; height:40px;"></td>`;
        }
        html += `<td><input type="number" class="cell-input" data-id="s-${i}" oninput="saveData()" style="width:100%; border:none; text-align:center; height:40px;"></td></tr>`;
    }

    html += `<tr><td colspan="2" class="label-cell">Demand</td>`;
    for (let j = 0; j < cols; j++) html += `<td><input type="number" class="cell-input" data-id="d-${j}" oninput="saveData()" style="width:100%; border:none; text-align:center; height:40px;"></td>`;
    html += `<td><input type="number" class="cell-input" data-id="total" oninput="saveData()" style="width:100%; border:none; text-align:center; height:40px;"></td></tr></table>`;

    html += `<div class="solve-container"><button class="btn-solve" onclick="solveAndShowVAM()">Solve</button></div>`;
    container.innerHTML = html;
    loadData();
}

function solveAndShowVAM() {
    const rowsInput = parseInt(document.getElementById('rows').value);
    const colsInput = parseInt(document.getElementById('cols').value);
    const container = document.getElementById('main-display-container');

    const currentData = {};
    document.querySelectorAll('input[data-id]').forEach(input => { 
        currentData[input.dataset.id] = parseFloat(input.value) || 0; 
    });

    let supplyArr = [];
    for (let i = 0; i < rowsInput; i++) supplyArr.push(currentData[`s-${i}`]);
    let demandArr = [];
    for (let j = 0; j < colsInput; j++) demandArr.push(currentData[`d-${j}`]);

    let costs = [];
    for (let i = 0; i < rowsInput; i++) {
        costs[i] = [];
        for (let j = 0; j < colsInput; j++) costs[i][j] = currentData[`c-${i}-${j}`];
    }

    let totalSupply = supplyArr.reduce((a, b) => a + b, 0);
    let totalDemand = demandArr.reduce((a, b) => a + b, 0);
    let finalRows = rowsInput, finalCols = colsInput;

    if (totalSupply > totalDemand) {
        finalCols++;
        demandArr.push(totalSupply - totalDemand);
        costs.forEach(row => row.push(0));
    } else if (totalDemand > totalSupply) {
        finalRows++;
        supplyArr.push(totalDemand - totalSupply);
        costs.push(new Array(finalCols).fill(0));
    }

    let supplyHistory = [...supplyArr].map(val => [val]);
    let demandHistory = [...demandArr].map(val => [val]);
    let rowCrossed = new Array(finalRows).fill(false);
    let colCrossed = new Array(finalCols).fill(false);
    let rowPenaltiesHistory = [];
    let colPenaltiesHistory = [];
    let allocations = Array.from({ length: finalRows }, () => Array(finalCols).fill(''));

    let stepCount = 0;
    let maxIterations = finalRows + finalCols;

    while (stepCount < maxIterations) {
        let uncrossedRowsIdx = [];
        let uncrossedColsIdx = [];
        for(let i=0; i<finalRows; i++) if(!rowCrossed[i]) uncrossedRowsIdx.push(i);
        for(let j=0; j<finalCols; j++) if(!colCrossed[j]) uncrossedColsIdx.push(j);
        
        if (uncrossedRowsIdx.length === 0 || uncrossedColsIdx.length === 0) break;

        let targetI = -1, targetJ = -1;
        let isAutomaticFill = (uncrossedRowsIdx.length === 1 || uncrossedColsIdx.length === 1);

        if (isAutomaticFill) {
            // AUTOMATIC FILL: Find min cost in the remaining line
            let minC = Infinity;
            for (let i of uncrossedRowsIdx) {
                for (let j of uncrossedColsIdx) {
                    if (costs[i][j] < minC) { minC = costs[i][j]; targetI = i; targetJ = j; }
                }
            }
            // IMPORTANT: We do NOT push to rowPenaltiesHistory or colPenaltiesHistory here.
        } else {
            // STANDARD VAM: Calculate differences
            let currentRowPenalties = new Array(finalRows).fill('&times;');
            let currentColPenalties = new Array(finalCols).fill('&times;');
            let maxPen = -1, candidates = [];

            for (let i of uncrossedRowsIdx) {
                let validCosts = uncrossedColsIdx.map(j => ({c: costs[i][j], j: j})).sort((a,b) => a.c - b.c);
                if (validCosts.length >= 2) {
                    let pen = validCosts[1].c - validCosts[0].c;
                    currentRowPenalties[i] = pen;
                    if (pen > maxPen) { maxPen = pen; candidates = [{type: 'row', idx: i, minCost: validCosts[0].c, targetJ: validCosts[0].j}]; }
                    else if (pen === maxPen) candidates.push({type: 'row', idx: i, minCost: validCosts[0].c, targetJ: validCosts[0].j});
                }
            }

            for (let j of uncrossedColsIdx) {
                let validCosts = uncrossedRowsIdx.map(i => ({c: costs[i][j], i: i})).sort((a,b) => a.c - b.c);
                if (validCosts.length >= 2) {
                    let pen = validCosts[1].c - validCosts[0].c;
                    currentColPenalties[j] = pen;
                    if (pen > maxPen) { maxPen = pen; candidates = [{type: 'col', idx: j, minCost: validCosts[0].c, targetI: validCosts[0].i}]; }
                    else if (pen === maxPen) candidates.push({type: 'col', idx: j, minCost: validCosts[0].c, targetI: validCosts[0].i});
                }
            }

            if (maxPen !== -1) {
                candidates.sort((a,b) => a.minCost - b.minCost);
                let best = candidates[0];
                if (best.type === 'row') {
                    targetI = best.idx; targetJ = best.targetJ;
                    currentRowPenalties[targetI] = String(currentRowPenalties[targetI]) + '&larr;';
                } else {
                    targetI = best.targetI; targetJ = best.idx;
                    currentColPenalties[targetJ] = String(currentColPenalties[targetJ]) + '&uarr;';
                }
            }
            // Only save history if we actually calculated penalties
            rowPenaltiesHistory.push(currentRowPenalties);
            colPenaltiesHistory.push(currentColPenalties);
        }

        if(targetI === -1 || targetJ === -1) break;

        let qty = Math.min(supplyArr[targetI], demandArr[targetJ]);
        allocations[targetI][targetJ] = qty;
        supplyArr[targetI] -= qty;
        demandArr[targetJ] -= qty;

        supplyHistory[targetI].push(supplyArr[targetI]);
        demandHistory[targetJ].push(demandArr[targetJ]);

        if (supplyArr[targetI] === 0) rowCrossed[targetI] = true;
        if (demandArr[targetJ] === 0) colCrossed[targetJ] = true;
        stepCount++;
    }

    let numSteps = rowPenaltiesHistory.length; // Use the actual number of saved steps
    
    // ... (Continue with your existing table building code using the new numSteps)

    /* BUILDING THE NEW LAYOUT TABLE */
    let html = `<h3>VAM Calculation Table</h3><table>`;
    
    html += `<tr>
        <th colspan="2" rowspan="2" class="label-cell">Destination &rarr;<br>Origins &darr;</th>
        <th colspan="${finalCols}" class="label-cell">Warehouse</th>
        <th rowspan="2" class="label-cell">Supply</th>
        <th colspan="${numSteps}" class="label-cell">Cost Difference</th>
    </tr><tr>`;
    
    for(let j=0; j<finalCols; j++) html += `<th class="label-cell">${j < colsInput ? String.fromCharCode(80 + j) : 'Dummy'}</th>`;
    // Using standard numbers (1, 2, 3...) for steps instead of roman numerals based on new image
    for(let p=1; p<=numSteps; p++) html += `<th class="label-cell">${p}</th>`;
    html += `</tr>`;

    // Data / Factory Rows
    for(let i=0; i<finalRows; i++) {
        html += `<tr><td colspan="2" class="label-cell">${i < rowsInput ? "Factory " + String.fromCharCode(65 + i) : "Dummy"}</td>`;
        
        for(let j=0; j<finalCols; j++) {
            // Apply line strikes dynamically based on crossed arrays
            let cellClasses = [];
            if (rowCrossed[i]) cellClasses.push("strike-row");
            if (colCrossed[j]) cellClasses.push("strike-col");

            let allocBoxHtml = allocations[i][j] !== '' ? `<div class="allocation-box">${allocations[i][j]}</div>` : '';
            html += `<td class="${cellClasses.join(' ')}">${allocBoxHtml}<div class="main-cost">${costs[i][j]}</div></td>`;
        }
        
        // Print history joined by '/'
        html += `<td class="label-cell">${supplyHistory[i].join('/')}</td>`;
        
        for (let k = 0; k < numSteps; k++) {
            let pVal = rowPenaltiesHistory[k] ? rowPenaltiesHistory[k][i] : '';
            html += `<td class="penalty-cell">${pVal !== undefined ? pVal : ''}</td>`;
        }
        html += `</tr>`;
    }

    // Demand Row
    html += `<tr><td colspan="2" class="label-cell">Demand</td>`;
    for(let j=0; j<finalCols; j++) {
         // Print history joined by '/'
         html += `<td class="label-cell">${demandHistory[j].join('/')}</td>`;
    }
    html += `<td class="label-cell">${Math.max(totalSupply, totalDemand)}</td>`;
    html += `<td colspan="${numSteps}" class="empty-block"></td></tr>`;

    // Column Cost Difference Rows
    for(let p=1; p<=numSteps; p++) {
        html += `<tr>`;
        if(p === 1) html += `<td rowspan="${numSteps}" class="label-cell" style="vertical-align: middle;"><div class="vertical-text">Cost Diff.</div></td>`;
        
        html += `<td class="label-cell">${p}</td>`;
        
        for(let j=0; j<finalCols; j++) {
            let pVal = colPenaltiesHistory[p-1] ? colPenaltiesHistory[p-1][j] : '';
            html += `<td class="penalty-cell">${pVal !== undefined ? pVal : ''}</td>`;
        }
        
html += `<td colspan="${numSteps + 1}" class="empty-block"></td></tr>`;
    }
    
    html += `</table>`;

    // --- CALL THE NEW FUNCTION HERE ---
    html += calculateCostSummary(allocations, costs, finalRows, finalCols);

    html += `<div class="solve-container"><button class="btn-generate" onclick="generateTable()">Edit Inputs</button></div>`;
    container.innerHTML = html;
}

// Romanize function expanded to support up to 15 iterations (standard matrices usually finish well before)
function romanize(num) { 
    const map = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV"]; 
    return map[num] || num; 
}

// Utility functions for saving, loading, and resetting data
function saveData() {
    const data = {};
    document.querySelectorAll('input[data-id]').forEach(i => data[i.dataset.id] = i.value);
    data.r = document.getElementById('rows').value;
    data.c = document.getElementById('cols').value;
    localStorage.setItem('vam_final_data', JSON.stringify(data));
}

function loadData() {
    const saved = localStorage.getItem('vam_final_data');
    if (!saved) return;
    const data = JSON.parse(saved);
    document.querySelectorAll('input[data-id]').forEach(i => { if(data[i.dataset.id]) i.value = data[i.dataset.id]; });
}

function resetAll() {
    localStorage.removeItem('vam_final_data');
    document.getElementById('rows').value = 3;
    document.getElementById('cols').value = 4;
    document.getElementById('main-display-container').innerHTML = "";
}

function calculateCostSummary(allocations, costs, finalRows, finalCols) {
    let calculationSteps = [];
    let totalCost = 0;

    for (let i = 0; i < finalRows; i++) {
        for (let j = 0; j < finalCols; j++) {
            if (allocations[i][j] !== '') {
                let allocated = allocations[i][j];
                let cost = costs[i][j];
                calculationSteps.push(`(${allocated} &times; ${cost})`);
                totalCost += (allocated * cost);
            }
        }
    }

    return `
    <div class="cost-summary" style="margin-top: 20px; padding: 15px; background: #f8f9fa; border-left: 4px solid #28a745; border-radius: 4px;">
        <p style="margin-bottom: 10px;"><strong>The total transportation cost of initial solution using VAM can be calculated as:</strong></p>
        <p style="margin-bottom: 5px;">Z = &sum; (Occupied Unit &times; Corresponding Cost)</p>
        <p style="margin-bottom: 5px;">Z = ${calculationSteps.join(' + ')}</p>
        <p style="font-size: 18px; font-weight: bold; color: #d35400; margin-top: 10px;">Z = ${totalCost}</p>
    </div>
    `;
}

window.onload = () => {
    const saved = localStorage.getItem('vam_final_data');
    if (saved) {
        const d = JSON.parse(saved);
        document.getElementById('rows').value = d.r;
        document.getElementById('cols').value = d.c;
    }
};