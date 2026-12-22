# Sales dashboard reconciliation

[Monthly results](monthly.csv) · [Power BI workbook](first_Madhav%20Store%20Ecommerce%20Data.pbix)

The order and sales data came from a YouTube tutorial that used AI-generated examples. The figures below come from the two CSV files. Use them to check the 2018 totals in Power BI with all filters cleared. The workbook’s measures haven’t been verified.

| Metric | 2018 total |
| --- | ---: |
| Orders | 500 |
| Detail lines | 1,500 |
| Units | 5,615 |
| Sales | 437,771 |
| Profit | 36,963 |
| Average order value | 875.54 |
| Profit margin | 8.44% |

January led sales at 61,632. November earned the highest profit at 10,253. May, July, September and December recorded losses. The CSVs do not specify currency.

## Run the checks

From the repository root with Node.js 18 or newer, run

```sh
node report.js
node test.js
```

No external packages or network calls are required. Generated files are `reports/monthly.csv` and `reports/overall.csv`. The tests compare the monthly result with the tracked [snapshot](monthly.csv), check annual totals and exercise invalid inputs. Review changes before replacing the snapshot when new data arrives.

## Reconcile in Power BI

1. Import `Orders.csv` and `Details.csv`. Parse Order Date as day-month-year. Preserve Order ID as text.
2. Use a one-to-many relationship from Orders to Details on Order ID. Filter by month from Orders.
3. Create the following measures separately and format Margin as a percentage.

```dax
Order Count = DISTINCTCOUNT(Orders[Order ID])
Total Sales = SUM(Details[Amount])
Total Profit = SUM(Details[Profit])
Units Sold = SUM(Details[Quantity])
Average Order Value = DIVIDE([Total Sales], [Order Count])
Margin = DIVIDE([Total Profit], [Total Sales])
```

For the full year, divide total profit by total sales. Averaging the monthly percentages gives every month the same weight regardless of sales. The CSV expresses margin in percentage points, so 8.44 in the file corresponds to 8.44% in Power BI.

The script counts each order once and retains all its detail lines, including losses. It rejects duplicate order keys, orphan detail lines, orders without details, invalid dates, non-integer amounts or profits, and nonpositive or non-integer quantities. Zero sales produce a blank margin. Input must use the original headers and one physical line per record. Outputs contain aggregate figures only.
