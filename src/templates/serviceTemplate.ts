export interface ServiceConfig {
    packageName: string;
    serviceClassName: string;
    serviceDescription: string;
    methodName: string;
    inputDtoName: string;
    outputDtoName: string;
}

export class ServiceTemplate {
    public static generateServiceClass(config: ServiceConfig): string {
        const { packageName, serviceClassName, serviceDescription, methodName, inputDtoName, outputDtoName } = config;

        return `package ${packageName};

import ${packageName}.dto.${inputDtoName};
import ${packageName}.dto.${outputDtoName};
import org.springframework.stereotype.Service;

/**
 * ${serviceDescription}
 */
@Service
public class ${serviceClassName} {

    /**
     * ${methodName} method
     * 
     * @param request ${inputDtoName}
     * @return ${outputDtoName}
     */
    public ${outputDtoName} ${methodName}(${inputDtoName} request) {
        // TODO: Implement business logic
        ${outputDtoName} response = new ${outputDtoName}();
        
        return response;
    }
}
`;
    }

    public static generateInputDto(config: ServiceConfig): string {
        const { packageName, inputDtoName } = config;

        return `package ${packageName}.dto;

import lombok.Data;

/**
 * Input DTO for ${config.methodName}
 */
@Data
public class ${inputDtoName} {
    // TODO: Add fields
    private String id;
}
`;
    }

    public static generateOutputDto(config: ServiceConfig): string {
        const { packageName, outputDtoName } = config;

        return `package ${packageName}.dto;

import lombok.Data;

/**
 * Output DTO for ${config.methodName}
 */
@Data
public class ${outputDtoName} {
    // TODO: Add fields
    private String result;
    private String message;
}
`;
    }
}
