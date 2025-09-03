import { AppText } from '@/components/AppText';
import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import { LineChart } from 'react-native-chart-kit';

interface MarketItem {
  id: string;
  commodity: string;
  date: string;
  price: number;
  unit: string;
  priceChange?: number;
  image: string;
  category: string;
} 

const PriceHistoryChart = ({ data, range }: { data: MarketItem[], range: string }) => {
  const [chartError, setChartError] = useState(false);
  
  if (!data || data.length === 0) {
    return (
      <View style={styles.chartPlaceholder}>
        <Feather name="bar-chart-2" size={32} color="#A0AEC0" />
        <AppText style={styles.chartPlaceholderText}>No price data available</AppText>
      </View>
    );
  }

  // Fixed date parsing function
  const parseDateString = (dateString: string) => {
    const [month, day, year] = dateString.split('/').map(Number);
    return new Date(year, month - 1, day);
  };

  // Format dates based on selected range with improved display
  const formatDateLabel = (dateString: string) => {
    try {
      const date = parseDateString(dateString);
      if (range === '1w') {
        return date.toLocaleDateString('en-US', { weekday: 'short' });
      } else if (range === '1m') {
        return date.getDate().toString();
      } else {
        // For 3m range, only show every 2 weeks to prevent overcrowding
        const day = date.getDate();
        if (day % 14 === 0 || day === 1 || day === date.getDate()) {
          return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        }
        return ''; // Return empty string for dates we want to skip
      }
    } catch (error) {
      console.error('Error formatting date:', error);
      return '';
    }
  };

  // Prepare chart data with proper date sorting
  const sortedData = [...data].sort((a, b) => {
    const dateA = parseDateString(a.date).getTime();
    const dateB = parseDateString(b.date).getTime();
    return dateA - dateB;
  });

  const chartData = {
    labels: sortedData.map(item => formatDateLabel(item.date)),
    datasets: [{
      data: sortedData.map(item => item.price),
      color: (opacity = 1) => `rgba(72, 187, 120, ${opacity})`, // Brighter green
      strokeWidth: 3,
      fill: true,
      backgroundColor: (opacity = 0.1) => `rgba(72, 187, 120, ${opacity})` // Fill under line
    }]
  };

  return (
    <View style={styles.chartContainer}>
      <View style={styles.chartHeader}>
        <AppText style={styles.chartTitle}>Price Trend ({range})</AppText>
        <View style={styles.rangeBadge}>
          <AppText style={styles.rangeBadgeText}>{range.toUpperCase()}</AppText>
        </View>
      </View>
      
      {chartError ? (
        <View style={styles.chartPlaceholder}>
          <Feather name="alert-circle" size={24} color="#F56565" />
          <AppText style={styles.chartPlaceholderText}>Failed to load chart</AppText>
        </View>
      ) : (
        <LineChart
          data={chartData}
          width={Dimensions.get('window').width - 48}
          height={220}
          yAxisLabel="₦"
          yAxisSuffix=""
          yAxisInterval={1}
          fromZero={false}
          chartConfig={{
            backgroundColor: '#FFFFFF',
            backgroundGradientFrom: '#FFFFFF',
            backgroundGradientTo: '#FFFFFF',
            decimalPlaces: 2,
            color: (opacity = 1) => `rgba(74, 85, 104, ${opacity})`, // Text color
            labelColor: (opacity = 1) => `rgba(74, 85, 104, ${opacity})`,
            style: {
              borderRadius: 16
            },
            propsForDots: {
              r: '5',
              strokeWidth: '2',
              stroke: '#48BB78', // Matching green
              fill: '#FFFFFF'
            },
            propsForLabels: {
              fontSize: 10
            }
          }}
          bezier
          style={styles.chartStyle}
          withHorizontalLabels={range !== '3m'} // Hide horizontal labels for 3m range
          withVerticalLabels={true}
          onError={() => setChartError(true)}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  chartContainer: {
    marginVertical: 16,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2D3748',
  },
  rangeBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  rangeBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4A5568',
  },
  chartStyle: {
    borderRadius: 16,
    marginTop: 8,
  },
  chartPlaceholder: {
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F7FAFC',
    borderRadius: 16,
  },
  chartPlaceholderText: {
    color: '#718096',
    fontSize: 14,
    marginTop: 8,
  },
});

export default PriceHistoryChart;